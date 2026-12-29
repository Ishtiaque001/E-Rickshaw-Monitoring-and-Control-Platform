import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsPositive, ValidateIf } from 'class-validator';
import { CreateDriverDto } from './create-driver.dto.js';

export class RegisterDriverDto extends CreateDriverDto {
  @ApiPropertyOptional({
    description: 'Required for Admin; Owners must omit it.',
  })
  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @IsPositive()
  ownerId?: number;
}
