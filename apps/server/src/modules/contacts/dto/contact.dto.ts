import { IsOptional, IsString, MaxLength } from 'class-validator';

export class AddContactDto {
  @IsString()
  @MaxLength(128)
  account!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  remark?: string;
}

export class SendContactRequestDto {
  @IsString()
  @MaxLength(128)
  account!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  message?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  remark?: string;
}

export class UpdateContactDto {
  @IsOptional()
  @IsString()
  @MaxLength(32)
  remark?: string;
}
