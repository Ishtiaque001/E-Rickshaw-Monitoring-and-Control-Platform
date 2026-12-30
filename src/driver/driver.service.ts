import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, QueryFailedError, Repository } from 'typeorm';
import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard.js';
import { Owner } from '../owners/owner.entity.js';
import { UserRole } from '../users/entities/user.entity.js';
import { Driver } from './entities/driver.entites.js';
import type { RegisterDriverDto } from './dtos/register-driver.dto.js';
import type { UpdateDriverDto } from './dtos/update-driver.dto.js';
import type { QueryDriverDto } from './dtos/query-driver.dto.js';

type DriverActor = Pick<AuthenticatedRequest['user'], 'id' | 'role'>;

@Injectable()
export class DriverService {
  constructor(
    @InjectRepository(Driver) private readonly drivers: Repository<Driver>,
    @InjectRepository(Owner) private readonly owners: Repository<Owner>,
  ) {}

  async create(
    { ownerId: requestedOwnerId, ...details }: RegisterDriverDto,
    actor: DriverActor,
  ) {
    const scope = await this.ownerScope(actor);
    if (scope.ownerId !== undefined && requestedOwnerId !== undefined) {
      throw new BadRequestException('Owners must not supply ownerId');
    }
    const ownerId = scope.ownerId ?? requestedOwnerId;
    if (ownerId === undefined) {
      throw new BadRequestException(
        'ownerId is required when registering a driver for an owner',
      );
    }
    if (
      scope.ownerId === undefined &&
      !(await this.owners.existsBy({ id: ownerId }))
    ) {
      throw new NotFoundException('Owner not found');
    }

    this.validateDateOfBirth(details.dateOfBirth);
    try {
      return await this.drivers.save(
        this.drivers.create({ ...details, ownerId }),
      );
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const { code } = error.driverError as { code?: string };
        if (code === '23503') throw new NotFoundException('Owner not found');
        if (code === '23505')
          throw new ConflictException('Driver already exists');
      }
      throw error;
    }
  }

  async findAll(query: QueryDriverDto, actor: DriverActor) {
    const { search, page = 1, limit = 10 } = query;
    const scope = await this.ownerScope(actor);
    const where = search
      ? [
          { ...scope, name: ILike(`%${search}%`) },
          { ...scope, phone: ILike(`%${search}%`) },
        ]
      : scope;

    const [data, total] = await this.drivers.findAndCount({
      where,
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number, actor: DriverActor) {
    const driver = await this.drivers.findOneBy({
      id,
      ...(await this.ownerScope(actor)),
    });
    if (!driver) throw new NotFoundException('Driver not found');
    return driver;
  }

  async update(id: number, details: UpdateDriverDto, actor: DriverActor) {
    const criteria = { id, ...(await this.ownerScope(actor)) };
    if (Object.values(details).every((value) => value === undefined)) {
      if (!(await this.drivers.existsBy(criteria))) {
        throw new NotFoundException('Driver not found');
      }
    } else {
      if (details.dateOfBirth !== undefined)
        this.validateDateOfBirth(details.dateOfBirth);
      const result = await this.drivers.update(criteria, details);
      if (!result.affected) throw new NotFoundException('Driver not found');
    }

    return 'Driver updated successfully';
  }

  async remove(id: number, actor: DriverActor) {
    const criteria = { id, ...(await this.ownerScope(actor)) };
    try {
      const result = await this.drivers.delete(criteria);
      if (!result.affected) throw new NotFoundException('Driver not found');
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === '23503'
      ) {
        throw new ConflictException('Driver is referenced by an application');
      }
      throw error;
    }

    return { message: 'Driver deleted successfully' };
  }

  private async ownerScope(actor: DriverActor): Promise<{ ownerId?: number }> {
    if (actor.role !== UserRole.OWNER) return {};

    const owner = await this.owners.findOneBy({ userId: actor.id });
    if (!owner)
      throw new ForbiddenException(
        'No owner profile is linked to this account',
      );
    return { ownerId: owner.id };
  }

  private validateDateOfBirth(dateOfBirth: string): void {
    const birthDate = dateOfBirth.slice(0, 10);
    const parsed = new Date(`${birthDate}T00:00:00Z`);

    if (
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== birthDate
    ) {
      throw new BadRequestException('Invalid date of birth');
    }

    const [day, month, year] = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
      .format(new Date())
      .split('/')
      .map(Number);

    const [birthYear, birthMonth, birthDay] = birthDate.split('-').map(Number);
    const birthdayPassed =
      month > birthMonth || (month === birthMonth && day >= birthDay);
    const age = year - birthYear - (birthdayPassed ? 0 : 1);

    if (age < 18) {
      throw new BadRequestException('Driver must be at least 18 years old');
    }
  }
}
