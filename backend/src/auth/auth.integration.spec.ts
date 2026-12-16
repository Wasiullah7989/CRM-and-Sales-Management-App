import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { hash } from 'bcryptjs';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { Role, User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AppModule } from '../app.module.js';

describe('Authentication and role access', () => {
  let app: INestApplication<App>;
  let isActive = true;
  const secretName = 'JWT_SECRET';
  const originalSecret = process.env[secretName];
  const password = 'phase-two-password';
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'rep@example.test',
    passwordHash: '',
    firstName: 'Sam',
    lastName: 'Seller',
    role: Role.SALES_REP,
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeAll(async () => {
    process.env[secretName] = 'test-secret-with-at-least-thirty-two-characters';
    user.passwordHash = await hash(password, 4);

    const findUnique = vi.fn(
      async (args: { where: { email?: string; id?: string } }) => {
        const matches =
          args.where.email === user.email || args.where.id === user.id;
        return matches ? ({ ...user, isActive } satisfies User) : null;
      },
    );
    const prisma = { user: { findUnique } } as unknown as PrismaService;
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    if (originalSecret === undefined) {
      delete process.env[secretName];
    } else {
      process.env[secretName] = originalSecret;
    }
  });

  beforeEach(() => {
    isActive = true;
  });

  it('sets an httpOnly cookie and denies a sales rep access to admin routes', async () => {
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: user.email, password })
      .expect(200);
    const cookies = login.headers['set-cookie'] as string[];
    expect(cookies[0]).toContain('HttpOnly');

    await request(app.getHttpServer())
      .get('/users')
      .set('Cookie', cookies[0].split(';')[0])
      .expect(403);
  });

  it('rejects login for a deactivated user', async () => {
    isActive = false;

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: user.email, password })
      .expect(401);
  });
});
