import { PartialType,OmitType } from '@nestjs/swagger';
import { CreateUserDto } from './create-user.dto.js';

export class UpdateUserDto extends PartialType(CreateUserDto, {
  OmitType(CreateUserDto, ['role', 'password'] as const),
  skipNullProperties: false,
}) {}