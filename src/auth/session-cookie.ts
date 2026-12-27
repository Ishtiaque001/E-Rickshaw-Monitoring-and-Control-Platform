import { ForbiddenException } from '@nestjs/common';
import type { CookieOptions, Request } from 'express';

export const SESSION_COOKIE = 'pothchola_session';

export function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: process.env.AUTH_COOKIE_SECURE === 'true',
    sameSite: 'lax',
    path: '/',
  };
}

export function requireTrustedOrigin(request: Request) {
  const origins = (
    process.env.FRONTEND_ORIGINS ?? 'http://localhost:3000'
  ).split(',').map(origin => origin.trim());

  origins.push(
    process.env.BACKEND_ORIGIN ?? 'http://localhost:4000',
  );

  const origin = request.headers.origin;

  if (!origin || !origins.includes(origin)) {
    throw new ForbiddenException('Untrusted request origin');
  }
}

export function accessToken(request: Request) {
  if (request.headers.authorization !== undefined) {
    const parts = request.headers.authorization
      .trim()
      .split(/\s+/);

    return parts.length === 2 &&
      parts[0].toLowerCase() === 'bearer'
      ? parts[1]
      : undefined;
  }

  const cookie = request.headers.cookie
    ?.split(';')
    .map(part => part.trim())
    .find(part => part.startsWith(SESSION_COOKIE + '='));

  return cookie?.slice(SESSION_COOKIE.length + 1);
}