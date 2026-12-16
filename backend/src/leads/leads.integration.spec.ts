import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { hash } from 'bcryptjs';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { Role, User } from '../generated/prisma/client.js';
import { AppModule } from '../app.module.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('Leads API ownership', () => {
  let app: INestApplication<App>;
  const originalSecret = process.env.JWT_SECRET;
  const repId = '00000000-0000-4000-8000-000000000001';
  const leadId = '00000000-0000-4000-8000-000000000101';
  const password = 'lead-api-test-password';
  const rep = {
    id: repId,
    email: 'rep@example.test',
    passwordHash: '',
    firstName: 'Sales',
    lastName: 'Rep',
    role: Role.SALES_REP,
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret-with-at-least-thirty-two-characters';
    rep.passwordHash = await hash(password, 4);

    const findUnique = vi.fn(
      async (args: { where: { id?: string; email?: string } }) =>
        args.where.id === repId || args.where.email === rep.email
          ? ({ ...rep } satisfies User)
          : null,
    );
    const findFirst = vi.fn(async () => null);
    const prisma = {
      user: { findUnique, findFirst },
      lead: { findFirst, findMany: vi.fn(), count: vi.fn() },
    } as unknown as PrismaService;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  });

  it('hides another representative’s lead with a 404 response', async () => {
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: rep.email, password })
      .expect(200);
    const cookie = (login.headers['set-cookie'] as string[])[0].split(';')[0];

    await request(app.getHttpServer())
      .get(`/leads/${leadId}`)
      .set('Cookie', cookie)
      .expect(404);
  });

  it('rejects invalid lead IDs and invalid list filters', async () => {
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: rep.email, password })
      .expect(200);
    const cookie = (login.headers['set-cookie'] as string[])[0].split(';')[0];

    await request(app.getHttpServer())
      .get('/leads/not-a-uuid')
      .set('Cookie', cookie)
      .expect(400);

    await request(app.getHttpServer())
      .get('/companies/not-a-uuid')
      .set('Cookie', cookie)
      .expect(400);

    await request(app.getHttpServer())
      .get('/contacts/not-a-uuid')
      .set('Cookie', cookie)
      .expect(400);

    await request(app.getHttpServer())
      .patch('/deals/not-a-uuid/associations')
      .set('Cookie', cookie)
      .send({ companyId: repId })
      .expect(400);

    await request(app.getHttpServer())
      .get('/leads?status=INVALID')
      .set('Cookie', cookie)
      .expect(400);

    await request(app.getHttpServer())
      .post('/leads')
      .set('Cookie', cookie)
      .send({ name: 'Invalid owner', ownerId: null })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/leads/${leadId}`)
      .set('Cookie', cookie)
      .send({ name: null })
      .expect(400);
  });
});
