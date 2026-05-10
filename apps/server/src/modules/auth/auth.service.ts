import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'node:crypto';
import type { AuthSession, AuthTokens, SessionUser } from '@echochat/shared';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import type { JwtPayload } from '../../common/auth/auth.types.js';
import type { LoginDto, RegisterDto } from './dto/auth.dto.js';

const ACCESS_TOKEN_EXPIRES_IN_SECONDS = 15 * 60;
const REFRESH_TOKEN_EXPIRES_IN_DAYS = 30;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthSession> {
    const account = this.normalizeAccount(dto.account);
    const accountFields = this.resolveAccountFields(account);
    const existingUser = await this.findUserByAccount(account);

    if (existingUser) {
      throw new ConflictException('Account already exists.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const nickname = dto.nickname?.trim() || this.createDefaultNickname(account);

    const user = await this.prisma.user.create({
      data: {
        ...accountFields,
        passwordHash,
        nickname,
      },
    });

    return this.createSession(this.toSessionUser(user));
  }

  async login(dto: LoginDto): Promise<AuthSession> {
    const account = this.normalizeAccount(dto.account);
    const user = await this.findUserByAccount(account);

    if (!user) {
      throw new UnauthorizedException('Invalid account or password.');
    }

    const passwordMatched = await bcrypt.compare(dto.password, user.passwordHash);

    if (!passwordMatched) {
      throw new UnauthorizedException('Invalid account or password.');
    }

    return this.createSession(this.toSessionUser(user));
  }

  async refresh(refreshToken: string): Promise<AuthSession> {
    const tokenHash = this.hashToken(refreshToken);
    const storedToken = await this.prisma.refreshToken.findUnique({
      where: {
        tokenHash,
      },
      include: {
        user: true,
      },
    });

    if (!storedToken || storedToken.revokedAt || storedToken.expiresAt <= new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    await this.prisma.refreshToken.update({
      where: {
        id: storedToken.id,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return this.createSession(this.toSessionUser(storedToken.user));
  }

  async logout(userId: string, refreshToken: string) {
    await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        tokenHash: this.hashToken(refreshToken),
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return {
      success: true,
    };
  }

  private async createSession(user: SessionUser): Promise<AuthSession> {
    const tokens = await this.createTokens(user.id);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(tokens.refreshToken),
        expiresAt: this.getRefreshTokenExpiresAt(),
      },
    });

    return {
      ...tokens,
      user,
    };
  }

  private async createTokens(userId: string): Promise<AuthTokens> {
    const accessPayload: JwtPayload = {
      sub: userId,
      tokenType: 'access',
    };
    const refreshPayload: JwtPayload = {
      sub: userId,
      tokenType: 'refresh',
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
      }),
      this.jwtService.signAsync(
        {
          ...refreshPayload,
          jti: randomUUID(),
        },
        {
          secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
          expiresIn: `${REFRESH_TOKEN_EXPIRES_IN_DAYS}d`,
        },
      ),
    ]);

    return {
      accessToken,
      refreshToken,
      expiresIn: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
    };
  }

  private async findUserByAccount(account: string) {
    if (this.isEmail(account)) {
      return this.prisma.user.findUnique({
        where: {
          email: account,
        },
      });
    }

    return this.prisma.user.findUnique({
      where: {
        mobile: account,
      },
    });
  }

  private resolveAccountFields(account: string) {
    if (this.isEmail(account)) {
      return {
        email: account,
      };
    }

    if (!this.isMobile(account)) {
      throw new BadRequestException('Account must be a valid email address or mobile number.');
    }

    return {
      mobile: account,
    };
  }

  private normalizeAccount(account: string) {
    return account.trim().toLowerCase();
  }

  private isEmail(account: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account);
  }

  private isMobile(account: string) {
    return /^\+?[0-9]{6,20}$/.test(account);
  }

  private createDefaultNickname(account: string) {
    return account.includes('@') ? account.split('@')[0] : `用户${account.slice(-4)}`;
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private getRefreshTokenExpiresAt() {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRES_IN_DAYS);
    return expiresAt;
  }

  private toSessionUser(user: {
    id: string;
    nickname: string;
    avatarUrl: string | null;
    mobile: string | null;
    email: string | null;
  }): SessionUser {
    return {
      id: user.id,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      mobile: user.mobile,
      email: user.email,
    };
  }
}
