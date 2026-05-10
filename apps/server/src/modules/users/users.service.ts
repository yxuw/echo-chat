import { Injectable, NotFoundException } from '@nestjs/common';
import type { SessionUser } from '@echochat/shared';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import type { UpdateProfileDto } from '../auth/dto/auth.dto.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string): Promise<SessionUser> {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        nickname: true,
        avatarUrl: true,
        mobile: true,
        email: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return user;
  }

  async updateMe(userId: string, dto: UpdateProfileDto): Promise<SessionUser> {
    const user = await this.prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        nickname: dto.nickname?.trim(),
        avatarUrl: dto.avatarUrl?.trim(),
      },
      select: {
        id: true,
        nickname: true,
        avatarUrl: true,
        mobile: true,
        email: true,
      },
    });

    return user;
  }
}
