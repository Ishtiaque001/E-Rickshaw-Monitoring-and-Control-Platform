import 'reflect-metadata';
import type { AuthSessionsService } from '../auth-sessions.service.js';
import { describe, it, expect, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';

import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';

import { JwtService } from '@nestjs/jwt';
import { RolesGuard } from './roles.guard.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { User, UserRole } from '../../users/entities/user.entity.js';

function createContext(request: object): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    getHandler: () => function handler() {},
    getClass: () => class TestController {},
  } as unknown as ExecutionContext;
}

describe('Role-based authorization', () => {
  const reflector = {
    getAllAndOverride: vi.fn().mockReturnValue([UserRole.ADMIN]),
  } as unknown as Reflector;

  const guard = new RolesGuard(reflector);

  it('allows an admin', () => {
    const context = createContext({
      user: { role: UserRole.ADMIN },
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('blocks an operator', () => {
    const context = createContext({
      user: { role: UserRole.OPERATOR },
    });

    expect(guard.canActivate(context)).toBe(false);
  });

  it('blocks a verifier', () => {
    const context = createContext({
      user: { role: UserRole.VERIFIER },
    });

    expect(guard.canActivate(context)).toBe(false);
  });

  it('blocks an unauthenticated user', () => {
    expect(guard.canActivate(createContext({}))).toBe(false);
  });
});

describe('JWT authentication', () => {
  const secret = 'local-unit-test-secret';
  const jwt = new JwtService();

  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Test Operator',
    email: 'operator@example.com',
    role: UserRole.OPERATOR,
    isActive: true,
    sessionVersion: 0,
  };


  const config = {
    getOrThrow: vi.fn().mockReturnValue(secret),
  } as unknown as ConfigService;

const makeGuard = (
  account: object | null,
  revoked = false,
) => {
  const repository = {
    findOneBy: vi.fn().mockResolvedValue(account),
  } as unknown as Repository<User>;

  const sessions = {
    isRevoked: vi.fn().mockResolvedValue(revoked),
  } as unknown as AuthSessionsService;

  return new JwtAuthGuard(
    jwt,
    config,
    repository,
    sessions,
  );
};

  const token = jwt.sign(
    {
      sub: user.id,
      role: UserRole.ADMIN,
      sessionVersion: 0,
    },
    { secret },
  );

  it('rejects requests without a token', async () => {
    await expect(
      makeGuard(user).canActivate(
        createContext({ headers: {} }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects invalid tokens', async () => {
    await expect(
      makeGuard(user).canActivate(
        createContext({
          headers: { authorization: 'Bearer invalid-token' },
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a revoked token', async () => {
  await expect(
    makeGuard(user, true).canActivate(
      createContext({
        headers: {
          authorization: `Bearer ${token}`,
        },
      }),
    ),
  ).rejects.toBeInstanceOf(UnauthorizedException);
});

  it('rejects deactivated accounts', async () => {
    await expect(
      makeGuard({ ...user, isActive: false }).canActivate(
        createContext({
          headers: { authorization: `Bearer ${token}` },
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects deleted accounts', async () => {
    await expect(
      makeGuard(null).canActivate(
        createContext({
          headers: { authorization: `Bearer ${token}` },
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('uses the actual database role instead of trusting the token role', async () => {
    const request = {
      headers: { authorization: `Bearer ${token}` },
      user: undefined,
    };

    expect(
      await makeGuard(user).canActivate(createContext(request)),
    ).toBe(true);

    expect(request.user).toMatchObject({
      role: UserRole.OPERATOR,
    });
  });
  it('rejects tokens from an older session version', async () => {
  await expect(
    makeGuard({
      ...user,
      sessionVersion: 1,
    }).canActivate(
      createContext({
        headers: {
          authorization: `Bearer ${token}`,
        },
      }),
    ),
  ).rejects.toBeInstanceOf(UnauthorizedException);
});

it('rejects legacy tokens without a session version', async () => {
  const legacyToken = jwt.sign(
    { sub: user.id, role: UserRole.OPERATOR },
    { secret },
  );

  await expect(
    makeGuard(user).canActivate(
      createContext({
        headers: {
          authorization: `Bearer ${legacyToken}`,
        },
      }),
    ),
  ).rejects.toBeInstanceOf(UnauthorizedException);
});


});