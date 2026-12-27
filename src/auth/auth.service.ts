import {
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from '../users/entities/user.entity.js';
import { LoginDto } from './dto/login.dto.js';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { randomUUID } from 'node:crypto';

import { QueryFailedError } from 'typeorm';

import { UserRole } from '../users/entities/user.entity.js';

import { Owner } from '../owners/owner.entity.js';

import {
  AuditLog,
  AuditAction,
} from '../audit-logs/entities/audit-log.entity.js';

import { RegisterOwnerDto } from './dto/register-owner.dto.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  async login(login: LoginDto) {
    try {
      if (Buffer.byteLength(login.password, 'utf8') > 72) {
        throw new UnauthorizedException('Invalid email or password');
      }

      const email = login.email.trim().toLowerCase();

      const user = await this.usersRepository
        .createQueryBuilder('user')
        .addSelect('user.passwordHash')
        .where('user.email = :email', { email })
        .getOne();

      if (user && user.isActive) {
        const matchPass = await bcrypt.compare(
          login.password,
          user.passwordHash,
        );

        if (matchPass) {
          const payloads = {
          sub: user.id,
          role: user.role,
          sessionVersion: user.sessionVersion,
        };

          const access_token = await this.jwtService.signAsync(payloads, {jwtid: randomUUID(),});
          return {
            access_token,
            token_type: 'Bearer',
            expires_in: 86400,
            user: {
              id: user.id,
              name: user.name,
              email: user.email,
              role: user.role,
            },
          };
        } else {
          throw new UnauthorizedException('Invalid email or password');
        }
      } else {
        throw new UnauthorizedException('Invalid email or password');
      }
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new InternalServerErrorException('Login failed');
    }
  
  }
  async registerOwner(dto: RegisterOwnerDto) {
  const name = dto.name.trim();
  const address = dto.address.trim();
  const reference = dto.identityDocumentReference.trim();

  if (!name || !address || !reference) {
    throw new BadRequestException(
      'Name, address and document reference are required',
    );
  }

  if (Buffer.byteLength(dto.password, 'utf8') > 72) {
    throw new BadRequestException('Password is too long');
  }

  const passwordHash = await bcrypt.hash(dto.password, 12);

  try {
    return await this.usersRepository.manager.transaction(
      async (manager) => {
        const users = manager.getRepository(User);
        const owners = manager.getRepository(Owner);

        const user = await users.save(
          users.create({
            name,
            email: dto.email.trim().toLowerCase(),
            passwordHash,
            role: UserRole.OWNER,
            isActive: true,
          }),
        );

        const owner = await owners.save(
          owners.create({
            name,
            phone: dto.phone,
            address,
            identityDocumentReference: reference,
            userId: user.id,
          }),
        );

        await manager.getRepository(AuditLog).save({
          actorId: user.id,
          actorRole: UserRole.OWNER,
          action: AuditAction.USER_CREATED,
          targetType: 'users',
          targetId: user.id,
        });

        return {
          id: user.id,
          ownerId: owner.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    );
  } catch (error) {
    if (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string }).code === '23505'
    ) {
      throw new ConflictException(
        'Email or phone number already registered',
      );
    }

    throw error;
  }
}

async getOwnerProfile(userId: string) {
  const owner = await this.usersRepository.manager
    .getRepository(Owner)
    .findOneBy({ userId });

  if (!owner) {
    throw new NotFoundException('Owner profile not linked');
  }

  return {
    id: owner.id,
    name: owner.name,
    phone: owner.phone,
    address: owner.address,
  };
}
}
