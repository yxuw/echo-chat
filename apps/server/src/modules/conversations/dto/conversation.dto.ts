import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateDirectConversationDto {
  @IsOptional()
  @IsString()
  @MaxLength(128)
  account?: string;

  @IsOptional()
  @IsString()
  userId?: string;
}

export class CreateGroupConversationDto {
  @IsOptional()
  @IsString()
  @MaxLength(32)
  title?: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  memberUserIds!: string[];
}

export class UpdateConversationDto {
  @IsOptional()
  @IsString()
  @MaxLength(32)
  title?: string;
}

export class AddGroupMembersDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  memberUserIds!: string[];
}

export class UpdateConversationSettingsDto {
  @IsOptional()
  @IsBoolean()
  pinned?: boolean;

  @IsOptional()
  @IsBoolean()
  muted?: boolean;
}

export class UpdateGroupMemberRoleDto {
  @IsIn(['OWNER', 'ADMIN', 'MEMBER'])
  role!: 'OWNER' | 'ADMIN' | 'MEMBER';
}

export class SendMessageDto {
  @IsOptional()
  @IsIn(['TEXT', 'IMAGE', 'AUDIO', 'FILE', 'SYSTEM'])
  type?: 'TEXT' | 'IMAGE' | 'AUDIO' | 'FILE' | 'SYSTEM';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  text?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1024)
  url?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  fileName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  mimeType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  size?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  duration?: number;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  clientMessageId?: string;
}

export class ListMessagesQueryDto {
  @IsOptional()
  @IsISO8601()
  beforeSentAt?: string;

  @IsOptional()
  @IsISO8601()
  afterSentAt?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 30;
}

export class SyncConversationsQueryDto {
  @IsOptional()
  @IsISO8601()
  after?: string;
}
