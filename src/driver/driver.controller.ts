import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Param,
  Delete,
  Body,
  Query,
  ParseIntPipe,
  UseGuards,
  Req,
  Header,
} from '@nestjs/common';
import { DriverService } from './driver.service.js';
import { RegisterDriverDto } from './dtos/register-driver.dto.js';
import { UpdateDriverDto } from './dtos/update-driver.dto.js';
import { QueryDriverDto } from './dtos/query-driver.dto.js';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../users/entities/user.entity.js';

@ApiTags('Drivers')
@ApiBearerAuth()
@ApiResponse({
  status: 400,
  description: 'Invalid input, query parameters or driver ID.',
})
@ApiResponse({
  status: 401,
  description: 'Missing or invalid token, or inactive account.',
})
@Controller('drivers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.OWNER)
export class DriverController {
  constructor(private readonly driverService: DriverService) {}
  @Post()
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Register a driver' })
  @ApiResponse({
    status: 201,
    description: 'Driver created successfully.',
  })
  @ApiResponse({
    status: 409,
    description: 'A driver with the same unique details already exists.',
  })
  @Header('Cache-Control', 'private, no-store')
  create(@Body() dto: RegisterDriverDto, @Req() request: AuthenticatedRequest) {
    return this.driverService.create(dto, request.user);
  }

  @Get()
  @ApiOperation({
    summary: 'List drivers',
    description: 'Search by name or phone, with pagination.',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
  })
  @ApiQuery({
    name: 'page',
    required: false,
    schema: { type: 'integer', minimum: 1, default: 1 },
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    schema: {
      type: 'integer',
      minimum: 1,
      maximum: 100,
      default: 10,
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Returns drivers and pagination metadata.',
  })
  @Header('Cache-Control', 'private, no-store')
  findAll(
    @Query() query: QueryDriverDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.driverService.findAll(query, request.user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a driver by ID' })
  @ApiResponse({ status: 200, description: 'Driver found.' })
  @ApiResponse({ status: 404, description: 'Driver not found.' })
  @Header('Cache-Control', 'private, no-store')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.driverService.findOne(id, request.user);
  }

  @Put(':id')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Update a driver using PUT' })
  @ApiResponse({
    status: 200,
    description: 'Returns a driver update confirmation message.',
  })
  @ApiResponse({ status: 404, description: 'Driver not found.' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDriverDto: UpdateDriverDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.driverService.update(id, updateDriverDto, request.user);
  }
  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Partially update a driver using PATCH' })
  @ApiResponse({
    status: 200,
    description: 'Returns a driver update confirmation message.',
  })
  @ApiResponse({ status: 404, description: 'Driver not found.' })
  littleupdate(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDriverDto: UpdateDriverDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.driverService.update(id, updateDriverDto, request.user);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Delete a driver' })
  @ApiResponse({
    status: 200,
    description: 'Returns a deletion confirmation message.',
  })
  @ApiResponse({ status: 404, description: 'Driver not found.' })
  @ApiResponse({
    status: 409,
    description: 'Driver is referenced by an application.',
  })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.driverService.remove(id, request.user);
  }
}
