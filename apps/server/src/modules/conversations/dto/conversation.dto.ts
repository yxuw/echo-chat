import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateDirectConversationDto {
  @IsOptional()
  @IsString()
  @MaxLength(128)
  account?: string;

  @IsOptional()
  @IsString()
  userId?: string;
}

export class SendTextMessageDto {
  @IsString()
  @MaxLength(2000)
  text!: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  clientMessageId?: string;
}
