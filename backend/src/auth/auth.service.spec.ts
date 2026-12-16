import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcryptjs';
import { AuthService } from './auth.service.js';
import type { LoginDto } from './dto/login.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Role } from '../generated/prisma/client.js';

vi.mock('bcryptjs', () => ({ compare: vi.fn() }));

describe('AuthService', () => {
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'rep@example.test',
    passwordHash: 'stored-hash',
    firstName: 'Sam',
    lastName: 'Seller',
    role: Role.SALES_REP,
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
  const findUnique = vi.fn();
  const signAsync = vi.fn();
  const service = new AuthService(
    { user: { findUnique } } as unknown as PrismaService,
    { signAsync } as unknown as JwtService,
  );
  const credentials: LoginDto = {
    email: 'rep@example.test',
    password: 'valid-password',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects inactive users without issuing a token', async () => {
    findUnique.mockResolvedValue({ ...user, isActive: false });

    await expect(service.login(credentials)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(signAsync).not.toHaveBeenCalled();
  });

  it('rejects an incorrect password', async () => {
    findUnique.mockResolvedValue(user);
    vi.mocked(compare).mockResolvedValue(false);

    await expect(service.login(credentials)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(signAsync).not.toHaveBeenCalled();
  });

  it('returns a public user and signs a token after valid credentials', async () => {
    findUnique.mockResolvedValue(user);
    vi.mocked(compare).mockResolvedValue(true);
    signAsync.mockResolvedValue('signed-token');

    await expect(service.login(credentials)).resolves.toEqual({
      accessToken: 'signed-token',
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });
    expect(signAsync).toHaveBeenCalledWith({ sub: user.id });
  });
});
