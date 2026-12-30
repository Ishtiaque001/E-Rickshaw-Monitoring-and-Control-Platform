import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { unlink } from 'node:fs/promises';
import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard.js';
import { Document } from '../document/entities/document.entity.js';
import { resolveDocumentPath } from '../document/document-storage.js';
import { Driver } from '../driver/entities/driver.entites.js';
import { Rickshaw } from '../rickshaws/rickshaw.entity.js';
import { User, UserRole } from '../users/entities/user.entity.js';
import { Application } from './entities/application.entity.js';
import { ApplicationStatus } from './enums/application-status.enum.js';
import type { CreateApplicationDto } from './dtos/create-application.dto.js';
import type { UpdateApplicationDto } from './dtos/update-application.dto.js';
import type { QueryApplicationDto } from './dtos/query-application.dto.js';

type ApplicationActor = Pick<AuthenticatedRequest['user'], 'id' | 'role'>;

@Injectable()
export class ApplicationService {
  private readonly logger = new Logger(ApplicationService.name);

  constructor(private readonly dataSource: DataSource) {}

  async create(dto: CreateApplicationDto, actor: ApplicationActor) {
    return this.dataSource.transaction(async (manager) => {
      const { driver, rickshaw } = await this.findPair(dto, actor, manager);
      const applications = manager.getRepository(Application);
      const saved = await applications.save(
        applications.create({
          driver,
          rickshaw,
          submittedBy: { id: actor.id },
          status: ApplicationStatus.PENDING,
          rejectionReason: null,
        }),
      );
      return this.findOne(saved.id, actor, manager);
    });
  }

  async findAll(query: QueryApplicationDto, actor: ApplicationActor) {
    const { status, search, page = 1, limit = 10 } = query;
    const qb = this.visibleApplications(actor, this.dataSource.manager);
    if (status) qb.andWhere('application.status = :status', { status });

    if (search) {
      qb.andWhere('(driver.name ILIKE :search OR driver.phone ILIKE :search)', {
        search: `%${search}%`,
      });
    }

    const [data, total] = await qb
      .orderBy('application.submittedAt', 'DESC')
      .addOrderBy('application.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(
    id: number,
    actor: ApplicationActor,
    manager = this.dataSource.manager,
  ) {
    const application = await this.visibleApplications(actor, manager)
      .andWhere('application.id = :id', { id })
      .getOne();
    if (!application) throw new NotFoundException('Application not found');
    return application;
  }

  private visibleApplications(actor: ApplicationActor, manager: EntityManager) {
    const qb = manager
      .getRepository(Application)
      .createQueryBuilder('application')
      .innerJoinAndSelect('application.driver', 'driver')
      .innerJoinAndSelect('application.rickshaw', 'rickshaw');

    if (actor.role === UserRole.OWNER) {
      qb.innerJoin('rickshaw.owner', 'owner')
        .andWhere('owner.userId = :userId', { userId: actor.id })
        .andWhere('driver.ownerId = rickshaw.ownerId');
    }

    return qb;
  }

  private async findPair(
    dto: CreateApplicationDto,
    actor: ApplicationActor,
    manager: EntityManager,
  ) {
    const lock = { mode: 'pessimistic_read' } as const;
    const driver = await manager
      .getRepository(Driver)
      .findOne({ where: { id: dto.driverId }, lock });
    if (!driver) throw new NotFoundException('Driver not found');

    const rickshaw = await manager.getRepository(Rickshaw).findOne({
      where: { id: dto.rickshawId },
      lock,
    });
    if (!rickshaw) throw new NotFoundException('Rickshaw not found');

    if (actor.role === UserRole.OWNER) {
      const permitted = await manager.getRepository(Rickshaw).existsBy({
        id: rickshaw.id,
        owner: { userId: actor.id },
      });
      if (!permitted || driver.ownerId !== rickshaw.ownerId) {
        throw new NotFoundException(
          'Driver or rickshaw not found for this owner',
        );
      }
    } else if (driver.ownerId !== rickshaw.ownerId) {
      throw new BadRequestException(
        'Driver and rickshaw must belong to the same owner',
      );
    }

    return { driver, rickshaw };
  }

  async lockPending(
    id: number,
    actor: ApplicationActor,
    manager: EntityManager,
  ) {
    const row = await manager.getRepository(Application).findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!row) throw new NotFoundException('Application not found');

    const application = await this.findOne(id, actor, manager);
    if (application.status !== ApplicationStatus.PENDING) {
      throw new ConflictException('Only pending applications can be changed');
    }
    return application;
  }

  async update(id: number, dto: UpdateApplicationDto, actor: ApplicationActor) {
    return this.dataSource.transaction(async (manager) => {
      const application = await this.lockPending(id, actor, manager);
      const { driver, rickshaw } = await this.findPair(
        {
          driverId: dto.driverId ?? application.driver.id,
          rickshawId: dto.rickshawId ?? application.rickshaw.id,
        },
        actor,
        manager,
      );

      if (
        driver.id !== application.driver.id ||
        rickshaw.id !== application.rickshaw.id
      ) {
        application.driver = driver;
        application.rickshaw = rickshaw;
        await manager.getRepository(Application).save(application);
      }
      return this.findOne(id, actor, manager);
    });
  }

  async remove(id: number, actor: ApplicationActor) {
    const documents = await this.dataSource.transaction(async (manager) => {
      await this.lockPending(id, actor, manager);
      const files = await manager
        .getRepository(Document)
        .findBy({ application: { id } });
      await manager.getRepository(Application).delete(id);
      return files;
    });

    await Promise.all(
      documents.map(async (document) => {
        try {
          await unlink(resolveDocumentPath(document.filePath));
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
            this.logger.warn(
              `Could not remove file for document ${document.id}`,
            );
          }
        }
      }),
    );
    return { message: 'Application cancelled successfully' };
  }

  async approve(id: number, actor: ApplicationActor) {
    return this.review(id, actor, ApplicationStatus.APPROVED, null);
  }

  async reject(id: number, actor: ApplicationActor, rejectionReason: string) {
    const reason = rejectionReason.trim();
    if (reason.length < 5) {
      throw new BadRequestException(
        'Rejection reason must contain at least 5 characters',
      );
    }
    return this.review(id, actor, ApplicationStatus.REJECTED, reason);
  }

  private async review(
    id: number,
    actor: ApplicationActor,
    status: ApplicationStatus.APPROVED | ApplicationStatus.REJECTED,
    reason: string | null,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const application = await this.lockPending(id, actor, manager);
      if (status === ApplicationStatus.APPROVED) {
        await this.findPair(
          {
            driverId: application.driver.id,
            rickshawId: application.rickshaw.id,
          },
          actor,
          manager,
        );
        if (
          !(await manager
            .getRepository(Document)
            .existsBy({ application: { id } }))
        ) {
          throw new BadRequestException(
            'Upload at least one supporting document before approval',
          );
        }
      }
      const reviewer = await manager
        .getRepository(User)
        .findOneBy({ id: actor.id });
      if (!reviewer) throw new NotFoundException('Admin user not found');
      application.status = status;
      application.reviewedBy = reviewer;
      application.rejectionReason = reason;
      await manager.getRepository(Application).save(application);
      return this.findOne(id, actor, manager);
    });
  }
}
