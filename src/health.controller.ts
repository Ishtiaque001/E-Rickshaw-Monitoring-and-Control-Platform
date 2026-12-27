import {
  Controller,
  Get,
  Header,
  ServiceUnavailableException,
} from '@nestjs/common';

import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

@Controller('health')
export class HealthController {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async getHealth() {
    try {
      await this.dataSource.query('SELECT 1');

      return {
        status: 'ok',
      };
    } catch {
      throw new ServiceUnavailableException(
        'Service unavailable',
      );
    }
  }
}