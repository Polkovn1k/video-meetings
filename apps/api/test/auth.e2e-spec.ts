import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { randomUUID } from 'crypto';
import { AppModule } from './../src/app.module';

interface AuthResponseBody {
  accessToken: string;
}

function decodeJwtPayload(token: string): Record<string, unknown> {
  const [, payload] = token.split('.');
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
}

function uniqueEmail(): string {
  return `auth-e2e-${randomUUID()}@example.com`;
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /auth/register', () => {
    it('creates a new user and returns a JWT access token', async () => {
      const email = uniqueEmail();
      const password = 'correct-horse-battery-staple';

      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email, password })
        .expect(201);

      const body = response.body as unknown as AuthResponseBody;
      expect(Object.keys(body)).toEqual(['accessToken']);
      expect(typeof body.accessToken).toBe('string');

      const payload = decodeJwtPayload(body.accessToken);
      expect(payload.email).toBe(email);
      expect(typeof payload.sub).toBe('string');
    });

    it('rejects registration with an email that is already taken', async () => {
      const email = uniqueEmail();
      const password = 'correct-horse-battery-staple';

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email, password })
        .expect(201);

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email, password })
        .expect(409);
    });

    it('rejects an invalid email format', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email: 'not-an-email', password: 'correct-horse-battery-staple' })
        .expect(400);
    });

    it('rejects a missing password', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email: uniqueEmail() })
        .expect(400);
    });

    it('rejects a missing email', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ password: 'correct-horse-battery-staple' })
        .expect(400);
    });

    it('returns 409 (not 500) when two concurrent registrations race on the same email', async () => {
      const email = uniqueEmail();
      const password = 'correct-horse-battery-staple';

      const [first, second] = await Promise.all([
        request(app.getHttpServer()).post('/auth/register').send({ email, password }),
        request(app.getHttpServer()).post('/auth/register').send({ email, password }),
      ]);

      const statuses = [first.status, second.status].sort();
      expect(statuses).toEqual([201, 409]);
    });

    it('does not return the raw password in the response', async () => {
      const email = uniqueEmail();
      const password = 'correct-horse-battery-staple';

      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email, password })
        .expect(201);

      expect(JSON.stringify(response.body)).not.toContain(password);
    });
  });

  describe('POST /auth/login', () => {
    const password = 'correct-horse-battery-staple';
    let email: string;

    beforeEach(async () => {
      email = uniqueEmail();
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email, password })
        .expect(201);
    });

    it('logs an existing user in and returns a JWT access token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(200);

      const body = response.body as unknown as AuthResponseBody;
      expect(Object.keys(body)).toEqual(['accessToken']);
      expect(typeof body.accessToken).toBe('string');

      const payload = decodeJwtPayload(body.accessToken);
      expect(payload.email).toBe(email);
      expect(typeof payload.sub).toBe('string');
    });

    it('rejects a login for an unknown email', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: uniqueEmail(), password })
        .expect(401);
    });

    it('rejects a login with the wrong password', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password: 'wrong-password' })
        .expect(401);
    });

    it('rejects a missing password', async () => {
      await request(app.getHttpServer()).post('/auth/login').send({ email }).expect(400);
    });

    it('rejects a missing email', async () => {
      await request(app.getHttpServer()).post('/auth/login').send({ password }).expect(400);
    });
  });
});
