import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LicensesService } from './licenses.service.js';
import { CreateLicenseDto } from './dto/create-license.dto.js';
import { UpdateLicenseDto } from './dto/update-license.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../users/entities/user.entity.js';

// Import your team's JWT and role guards here.
@ApiTags('Licenses')
@ApiBearerAuth()
@Controller('licenses')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class LicensesController {

  constructor(
    private readonly licensesService: LicensesService,
  ) {}

  @Post('issue')
  issueLicense(
    @Body() dto: CreateLicenseDto,
  ) {
  return this.licensesService.issueLicense(dto);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  findAll(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
  ) {
    return this.licensesService.findAll(
      Number(page),
      Number(limit),
    );
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  findOne(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.licensesService.findOne(id);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLicenseDto,
  ) {
    return this.licensesService.update(id, dto);
  }

  @Patch(':id')
  partialUpdate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLicenseDto,
  ) {
    return this.licensesService.update(id, dto);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.licensesService.remove(id);
  }

  @Patch(':id/suspend')
  suspend(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.licensesService.suspend(id);
  }

  @Patch(':id/cancel')
  cancel(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.licensesService.cancel(id);
  }
}
