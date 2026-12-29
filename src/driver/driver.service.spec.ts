import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { Owner } from '../owners/owner.entity.js';
import { UserRole } from '../users/entities/user.entity.js';
import { DriverService } from './driver.service.js';
import { Driver } from './entities/driver.entites.js';

const actor = { id: 'owner-user', role: UserRole.OWNER };

function setup() {
  const drivers = {
    create: vi.fn((fields: object) => fields),
    save: vi.fn(async (fields: object) => fields),
    findAndCount: vi.fn().mockResolvedValue([[], 0]),
    findOneBy: vi.fn().mockResolvedValue(null),
    update: vi.fn().mockResolvedValue({ affected: 0 }),
    delete: vi.fn().mockResolvedValue({ affected: 0 }),
  };
  const owners = { findOneBy: vi.fn().mockResolvedValue({ id: 17 }) };
  const service = new DriverService(
    drivers as unknown as Repository<Driver>,
    owners as unknown as Repository<Owner>,
  );
  return { drivers, owners, service };
}

describe('Driver ownership', () => {
  it('binds registrations to the authenticated owner instead of a supplied owner ID', async () => {
    const { drivers, owners, service } = setup();
    const details = {
      name: 'Test Driver',
      phone: '01000000000',
      dateOfBirth: '1990-01-01',
      address: 'Test address',
    };

    await service.create(details, actor);
    expect(owners.findOneBy).toHaveBeenCalledWith({ userId: actor.id });
    expect(drivers.save).toHaveBeenCalledWith({ ...details, ownerId: 17 });
    await expect(
      service.create({ ...details, ownerId: 18 }, actor),
    ).rejects.toThrow('Owners must not supply ownerId');
    expect(drivers.save).toHaveBeenCalledTimes(1);
  });

  it('scopes both branches of a name-or-phone search', async () => {
    const { drivers, service } = setup();
    await service.findAll({ search: 'test', page: 1, limit: 10 }, actor);
    expect(drivers.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: [
          expect.objectContaining({ ownerId: 17, name: expect.anything() }),
          expect.objectContaining({ ownerId: 17, phone: expect.anything() }),
        ],
      }),
    );
  });

  it('keeps owner scope in detail, update, and delete queries', async () => {
    const { drivers, service } = setup();
    await expect(service.findOne(42, actor)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.update(42, { name: 'Changed' }, actor),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(42, actor)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(drivers.findOneBy).toHaveBeenCalledWith({ id: 42, ownerId: 17 });
    expect(drivers.update).toHaveBeenCalledWith(
      { id: 42, ownerId: 17 },
      { name: 'Changed' },
    );
    expect(drivers.delete).toHaveBeenCalledWith({ id: 42, ownerId: 17 });
  });

  it('denies an owner without a linked profile before reading drivers', async () => {
    const { drivers, owners, service } = setup();
    owners.findOneBy.mockResolvedValue(null);
    await expect(service.findOne(42, actor)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(drivers.findOneBy).not.toHaveBeenCalled();
  });
});
