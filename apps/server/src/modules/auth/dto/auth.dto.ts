import { IsOptional, IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString()
  @MaxLength(128)
  account!: string;

  @IsString()
  @MinLength(6)
  @MaxLength(72)
  password!: string;

  @IsOptional()
  @IsString()
  @Length(1, 32)
  nickname?: string;
}

export class LoginDto {
  @IsString()
  @MaxLength(128)
  account!: string;

  @IsString()
  @MinLength(6)
  @MaxLength(72)
  password!: string;
}

export class RefreshTokenDto {
  @IsString()
  refreshToken!: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @Length(1, 32)
  nickname?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  @Matches(/^(https?:\/\/.+|\/api\/uploads\/.+)$/i, {
    message: 'avatarUrl must be a valid http(s) URL or an uploaded asset path.',
  })
  avatarUrl?: string;
}
