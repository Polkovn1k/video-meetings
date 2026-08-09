import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export const MAX_USER_NAME_LENGTH = 100;

export class UpdateProfileDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_USER_NAME_LENGTH)
  name!: string;
}
