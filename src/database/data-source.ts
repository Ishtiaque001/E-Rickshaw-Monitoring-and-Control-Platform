import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { fileURLToPath } from 'node:url';

import { User } from '../users/entities/user.entity.js';
import { Owner } from '../owners/owner.entity.js';
import { Rickshaw } from '../rickshaws/rickshaw.entity.js';
import { Driver } from '../driver/entities/driver.entites.js';
import { Application } from '../application/entities/application.entity.js';
import { Document } from '../document/entities/document.entity.js';
import { License } from '../licenses/entities/license.entity.js';
import { VerificationLog } from '../verification/entities/verification-log.entity.js';
import { AuditLog } from '../audit-logs/entities/audit-log.entity.js';

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,

  entities: [
    User,
    Owner,
    Rickshaw,
    Driver,
    Application,
    Document,
    License,
    VerificationLog,
    AuditLog,
  ],

  migrations: [
    fileURLToPath(new URL('./migrations/*.js', import.meta.url)),
  ],

  synchronize: false,
});