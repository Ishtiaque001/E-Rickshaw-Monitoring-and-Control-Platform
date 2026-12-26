import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';
import type { Request, Response } from 'express';

@Injectable()
export class RedisRateLimitGuard
  implements CanActivate, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(RedisRateLimitGuard.name);
  private readonly redis: ReturnType<typeof createClient>;

  constructor(config: ConfigService) {
    this.redis = createClient({
      url: config.getOrThrow<string>('REDIS_URL'),
      disableOfflineQueue: true,
      socket: {
        connectTimeout: 3000,
      },
    });

    this.redis.on('error', () => {
      this.logger.warn('Redis connection error');
    });
  }

  async onModuleInit() {
    await this.redis.connect();
    this.logger.log('Redis rate limiter connected');
  }

  onModuleDestroy() {
    if (this.redis.isOpen) {
      this.redis.destroy();
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    const ip =
      request.ip ?? request.socket.remoteAddress ?? 'unknown';

    const controller = context.getClass().name;
    const handler = context.getHandler().name;

    let bucket = 'general';
    let limit = 120;

    if (
      controller === 'AuthController' &&
      ['login', 'register', 'registerOwner'].includes(handler)
    ) {
      bucket = 'auth';
      limit = 5;
    } else if (controller === 'VerificationController') {
      bucket = 'verify';
      limit = 30;
    }

    const key = `ratelimit:${bucket}:${ip}`;

    let result: [number, number];

    try {
      result = (await this.redis.eval(
        `
        local count = redis.call('INCR', KEYS[1])
        if count == 1 then
          redis.call('EXPIRE', KEYS[1], ARGV[1])
        end
        return {count, redis.call('TTL', KEYS[1])}
        `,
        {
          keys: [key],
          arguments: ['60'],
        },
      )) as [number, number];
    } catch {
      throw new ServiceUnavailableException(
        'Rate limiter unavailable. Please try again.',
      );
    }

    if (result[0] > limit) {
      response.setHeader('Retry-After', Math.max(1, result[1]));

      throw new HttpException(
        'Too many requests. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}