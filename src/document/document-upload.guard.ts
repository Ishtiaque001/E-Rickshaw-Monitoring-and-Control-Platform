import {
  BadRequestException,
  CanActivate,
  ConflictException,
  ExecutionContext,
  Injectable,
  ParseIntPipe,
} from '@nestjs/common';
import { ApplicationService } from '../application/application.service.js';
import { ApplicationStatus } from '../application/enums/application-status.enum.js';
import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard.js';

@Injectable()
export class DocumentUploadGuard implements CanActivate {
  constructor(private readonly applications: ApplicationService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const raw = request.params.applicationId;
    if (typeof raw !== 'string')
      throw new BadRequestException('Invalid application ID');
    const id = await new ParseIntPipe().transform(raw, {
      type: 'param',
      data: 'applicationId',
    });
    if (typeof id !== 'number' || id < 1 || id > 2147483647) {
      throw new BadRequestException('Invalid application ID');
    }
    const application = await this.applications.findOne(id, request.user);
    if (application.status !== ApplicationStatus.PENDING) {
      throw new ConflictException(
        'Documents can only be uploaded to pending applications',
      );
    }
    return true;
  }
}
