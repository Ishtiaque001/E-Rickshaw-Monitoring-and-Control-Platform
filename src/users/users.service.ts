import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository, IsNull } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './entities/user.entity.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import { AuditAction } from '../audit-logs/entities/audit-log.entity.js';
import { UserRole } from './entities/user.entity.js';

type AuditActor = {
  id: string;
  role: UserRole;
};

export type PublicUser = Omit<
  User,
  'passwordHash' | 'sessionVersion' | 'archivedAt'
>;
@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly auditLogsService: AuditLogsService,
  ) {}
  async remove(id: string, actor: AuditActor) {
    return this.userRepo.manager.transaction(async (manager) => {
      const repository = manager.getRepository(User);

      const user = await repository.findOne({
        where: { id, archivedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });

      if (!user) {
        throw new NotFoundException('User not found');
      }

      if (
        id === actor.id ||
        user.role === UserRole.ADMIN ||
        user.role === UserRole.OWNER
      ) {
        throw new ForbiddenException('This account cannot be deleted');
      }

      if (user.isActive) {
        throw new ConflictException(
          'Deactivate the account before deleting it',
        );
      }

      await repository.update(id, {
        archivedAt: new Date(),
        isActive: false,
      });

      await this.auditLogsService.record(
        {
          actorId: actor.id,
          actorRole: actor.role,
          action: AuditAction.USER_ARCHIVED,
          targetType: 'users',
          targetId: id,
        },
        manager,
      );

      return { message: 'Account deleted successfully' };
    });
  }

  async create(dto: CreateUserDto, actor: AuditActor): Promise<PublicUser> {
    if (dto.role !== UserRole.OPERATOR && dto.role !== UserRole.VERIFIER) {
      throw new BadRequestException(
        'Only operator and verifier accounts can be created here',
      );
    }
    const name = this.validateName(dto.name);
    const passwordHash = await this.hashPassword(dto.password);

    try {
      return await this.userRepo.manager.transaction(async (manager) => {
        const repository = manager.getRepository(User);

        const user = repository.create({
          name,
          email: dto.email.trim().toLowerCase(),
          passwordHash,
          role: dto.role,
          isActive: true,
        });

        const savedUser = await repository.save(user);

        await this.auditLogsService.record(
          {
            actorId: actor.id,
            actorRole: actor.role,
            action: AuditAction.USER_CREATED,
            targetType: 'users',
            targetId: savedUser.id,
          },
          manager,
        );

        return this.toPublicUser(savedUser);
      });
    } catch (error) {
      this.handleDatabaseError(error);
    }
  }

  async findAll(): Promise<PublicUser[]> {
    const users = await this.userRepo.find({
      where: { archivedAt: IsNull() },
      order: {
        createdAt: 'DESC',
        id: 'DESC',
      },
    });

    return users.map((user) => this.toPublicUser(user));
  }

  async findOne(id: string): Promise<PublicUser> {
    const user = await this.getUserOrFail(id);
    return this.toPublicUser(user);
  }

  async update(
    id: string,
    dto: UpdateUserDto,
    actor: AuditActor,
  ): Promise<PublicUser> {
    const changes: Partial<User> = {};

    if (dto.name !== undefined) {
      changes.name = this.validateName(dto.name);
    }

    if (dto.email !== undefined) {
      changes.email = dto.email.trim().toLowerCase();
    }

    if (Object.keys(changes).length === 0) {
      throw new BadRequestException('Provide at least one field to update');
    }

    const user = await this.getUserOrFail(id);

    if (user.role === UserRole.OWNER) {
      throw new ForbiddenException(
        'Owner details must be managed through the owner module',
      );
    }

    return this.updateWithAudit(id, changes, AuditAction.USER_UPDATED, actor);
  }
  async activate(id: string, actor: AuditActor): Promise<PublicUser> {
    return this.updateWithAudit(
      id,
      { isActive: true },
      AuditAction.USER_ACTIVATED,
      actor,
    );
  }

  async deactivate(id: string, actor: AuditActor): Promise<PublicUser> {
    const user = await this.getUserOrFail(id);

    if (id === actor.id) {
      throw new ForbiddenException('You cannot deactivate your own account');
    }

    if (user.role === UserRole.ADMIN) {
      throw new ForbiddenException(
        'Administrator accounts cannot be deactivated',
      );
    }

    return this.updateWithAudit(
      id,
      { isActive: false },
      AuditAction.USER_DEACTIVATED,
      actor,
    );
  }
  private async updateWithAudit(
    id: string,
    changes: Partial<User>,
    action: AuditAction,
    actor: AuditActor,
  ): Promise<PublicUser> {
    try {
      return await this.userRepo.manager.transaction(async (manager) => {
        const repository = manager.getRepository(User);

        const result = await repository.update(
          { id, archivedAt: IsNull() },
          changes,
        );

        if (!result.affected) {
          throw new NotFoundException('User not found');
        }

        if (action === AuditAction.USER_DEACTIVATED) {
          await repository.increment(
            { id, archivedAt: IsNull() },
            'sessionVersion',
            1,
          );
        }

        const user = await repository.findOneBy({
          id,
          archivedAt: IsNull(),
        });

        if (!user) {
          throw new NotFoundException('User not found');
        }

        await this.auditLogsService.record(
          {
            actorId: actor.id,
            actorRole: actor.role,
            action,
            targetType: 'users',
            targetId: user.id,
          },
          manager,
        );

        return this.toPublicUser(user);
      });
    } catch (error) {
      this.handleDatabaseError(error);
    }
  }
  private async getUserOrFail(id: string): Promise<User> {
    const user = await this.userRepo.findOneBy({ id, archivedAt: IsNull() });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  private validateName(name: string): string {
    const trimmedName = name.trim();

    if (!trimmedName) {
      throw new BadRequestException('Name cannot be blank');
    }

    return trimmedName;
  }

  private async hashPassword(password: string): Promise<string> {
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new BadRequestException('Password cannot exceed 72 UTF-8 bytes');
    }

    return bcrypt.hash(password, 12);
  }

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private handleDatabaseError(error: unknown): never {
    if (error instanceof QueryFailedError) {
      const driverError = error.driverError as { code?: string };

      if (driverError.code === '23505') {
        throw new ConflictException('Email already exists');
      }
    }

    throw error;
  }
}
