import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { Repository } from 'typeorm';
import type { Request } from 'express';

import { User } from '../../users/entities/user.entity.js';

import { AuthSessionsService } from '../auth-sessions.service.js';

import {
  accessToken,
  requireTrustedOrigin,
} from '../session-cookie.js';

export type AuthenticatedRequest = Request & {
  user: Pick<
    User,
    'id' | 'name' | 'email' | 'role' | 'isActive'
  >;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,

    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,

    private readonly sessions: AuthSessionsService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    const token = accessToken(request);

    if (!token) {
      throw new UnauthorizedException(
        'Authentication required',
      );
    }

    if (
      request.headers.authorization === undefined &&
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method)
    ) {
      requireTrustedOrigin(request);
    }

    let userId: string;
    let sessionVersion: number;

    try {
      const payload = await this.jwtService.verifyAsync<{
        sub?: unknown;
        sessionVersion?: unknown;
      }>(token, {
        secret:
          this.configService.getOrThrow<string>('JWT_SECRET'),
        algorithms: ['HS256'],
      });

      if (
        typeof payload.sub !== 'string' ||
        !isUUID(payload.sub) ||
        typeof payload.sessionVersion !== 'number' ||
        !Number.isSafeInteger(payload.sessionVersion) ||
        payload.sessionVersion < 0
      ) {
        throw new UnauthorizedException();
      }

      userId = payload.sub;
      sessionVersion = payload.sessionVersion;

    } catch {
      throw new UnauthorizedException(
        'Invalid or expired token',
      );
    }

    if (await this.sessions.isRevoked(token)) {
      throw new UnauthorizedException('Session ended');
    }

    const user = await this.usersRepository.findOneBy({
      id: userId,
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Account unavailable');
    }

    if (user.sessionVersion !== sessionVersion) {
      throw new UnauthorizedException(
        'Session expired. Please log in again.',
      );
    }

    request.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    };

    return true;
  }
}