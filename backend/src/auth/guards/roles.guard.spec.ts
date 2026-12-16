import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../../generated/prisma/client.js';
import type { AuthUser } from '../auth-user.js';
import { RolesGuard } from './roles.guard.js';

describe('RolesGuard', () => {
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'rep@example.test',
    firstName: 'Sam',
    lastName: 'Seller',
    role: Role.SALES_REP,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  } satisfies AuthUser;
  const context = {
    getHandler: vi.fn(),
    getClass: vi.fn(),
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
  const getAllAndOverride = vi.fn();
  const guard = new RolesGuard({
    getAllAndOverride,
  } as unknown as Reflector);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('denies a sales rep access to an admin-only route', () => {
    getAllAndOverride.mockReturnValue([Role.ADMIN]);

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('allows the required role', () => {
    getAllAndOverride.mockReturnValue([Role.SALES_REP]);

    expect(guard.canActivate(context)).toBe(true);
  });
});
