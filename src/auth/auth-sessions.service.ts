import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';
import { createHash } from 'node:crypto';

@Injectable()
export class AuthSessionsService
  implements OnModuleInit, OnModuleDestroy
{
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
      console.warn('Session Redis unavailable');
    });
  }

  async onModuleInit() {
    await this.redis.connect();
  }

  onModuleDestroy() {
    if (this.redis.isOpen) {
      this.redis.destroy();
    }
  }

  private key(token: string) {
    const hash = createHash('sha256')
      .update(token)
      .digest('hex');

    return `auth:revoked:${hash}`;
  }

  async isRevoked(token: string) {
    try {
      return (await this.redis.exists(this.key(token))) === 1;
    } catch {
      throw new ServiceUnavailableException(
        'Session check unavailable',
      );
    }
  }

  async revoke(token: string) {
    try {
      await this.redis.set(this.key(token), '1', {
        EX: 86400,
      });
    } catch {
      throw new ServiceUnavailableException(
        'Unable to log out. Please retry.',
      );
    }
  }
}