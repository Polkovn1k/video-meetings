import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export const MAX_USER_NAME_LENGTH = 100;

export class UpdateProfileDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_USER_NAME_LENGTH)
  // Trim before the length check so the cap applies to the value that actually
  // gets stored (`User.updateName` trims too).
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  name!: string;
}
