import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { Driver } from '../driver/entities/driver.entites.js';
import { Rickshaw } from '../rickshaws/rickshaw.entity.js';
import { UserRole } from '../users/entities/user.entity.js';
import { ApplicationService } from './application.service.js';

const owner = { id: 'owner-account', role: UserRole.OWNER };

describe('Application ownership', () => {
  it('scopes owner reads by account and matching driver owner', async () => {
    const query = {
      innerJoinAndSelect: vi.fn().mockReturnThis(),
      innerJoin: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      getOne: vi.fn().mockResolvedValue(null),
    };
    const manager = {
      getRepository: vi
        .fn()
        .mockReturnValue({ createQueryBuilder: () => query }),
    };
    const service = new ApplicationService({
      manager,
    } as unknown as DataSource);
    await expect(service.findOne(7, owner)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(query.andWhere).toHaveBeenCalledWith('owner.userId = :userId', {
      userId: owner.id,
    });
    expect(query.andWhere).toHaveBeenCalledWith(
      'driver.ownerId = rickshaw.ownerId',
    );
  });

  it('rejects mismatched driver and rickshaw owners before writing', async () => {
    const manager = {
      getRepository(entity: unknown) {
        if (entity === Driver)
          return { findOne: async () => ({ id: 1, ownerId: 2 }) };
        if (entity === Rickshaw) {
          return {
            findOne: async () => ({ id: 3, ownerId: 4 }),
            existsBy: async () => true,
          };
        }
        throw new Error(
          'No application should be written for a mismatched pair',
        );
      },
    };
    const service = new ApplicationService({
      transaction: (operation: (manager: unknown) => unknown) =>
        operation(manager),
    } as unknown as DataSource);
    const dto = { driverId: 1, rickshawId: 3 };
    await expect(service.create(dto, owner)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.create(dto, { id: 'admin', role: UserRole.ADMIN }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
