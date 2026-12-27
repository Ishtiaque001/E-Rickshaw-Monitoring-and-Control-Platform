import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
} from '@nestjs/swagger';

import type { Request, Response } from 'express';

import { AuthService } from './auth.service.js';
import { AuthSessionsService } from './auth-sessions.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterOwnerDto } from './dto/register-owner.dto.js';

import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { Roles } from './decorators/roles.decorator.js';

import { UserRole } from '../users/entities/user.entity.js';

import type {
  AuthenticatedRequest,
} from './guards/jwt-auth.guard.js';

import {
  accessToken,
  requireTrustedOrigin,
  SESSION_COOKIE,
  sessionCookieOptions,
} from './session-cookie.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessions: AuthSessionsService,
  ) {}

  @Post('register')
  @ApiOperation({ summary: 'Register an owner account' })
  registerOwner(@Body() dto: RegisterOwnerDto) {
    return this.authService.registerOwner(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login to an active account' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (req.headers.origin !== undefined) {
      requireTrustedOrigin(req);
    }

    const result = await this.authService.login(dto);

    res.cookie(SESSION_COOKIE, result.access_token, {
      ...sessionCookieOptions(),
      maxAge: result.expires_in * 1000,
    });

    res.setHeader('Cache-Control', 'no-store');

    return result;
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current account' })
  getProfile(@Req() req: AuthenticatedRequest) {
    return req.user;
  }

  @Get('owner')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER)
  @ApiBearerAuth()
  getOwnerProfile(@Req() req: AuthenticatedRequest) {
    return this.authService.getOwnerProfile(req.user.id);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async logout(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.sessions.revoke(accessToken(req)!);

    res.clearCookie(
      SESSION_COOKIE,
      sessionCookieOptions(),
    );
  }
}