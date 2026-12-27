import { APP_GUARD } from '@nestjs/core';
import { RedisRateLimitGuard } from './common/redis-rate-limit.guard.js';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { HealthController } from './health.controller.js';
import { OwnersModule } from './owners/owners.module.js';
import { RickshawsModule } from './rickshaws/rickshaws.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { AuditLogsModule } from './audit-logs/audit-logs.module.js';
import { LicensesModule } from './licenses/licenses.module.js';
import { VerificationModule } from './verification/verification.module.js';


import { ApplicationModule } from './application/application.module.js';
import { DriverModule } from './driver/driver.module.js';
import { DocumentModule } from './document/document.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.get<string>('DB_HOST', 'localhost'),
        port: Number(config.get<string>('DB_PORT', '5432')),
        username: config.get<string>('DB_USERNAME'),
        password: config.get<string>('DB_PASSWORD'),
        database: config.get<string>('DB_NAME'),
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),
    OwnersModule,
    RickshawsModule,
    AuthModule,
    UsersModule,
    AuditLogsModule,
    LicensesModule,
    VerificationModule,
    ApplicationModule,
    DriverModule,
    DocumentModule,
    LicensesModule
  ],
  controllers: [AppController, HealthController],  providers: [
  AppService,
  {
    provide: APP_GUARD,
    useClass: RedisRateLimitGuard,
  },
],
})
export class AppModule {}
