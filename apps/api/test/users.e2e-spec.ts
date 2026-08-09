import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { randomUUID } from 'crypto';
import { AppModule } from './../src/app.module';

interface ProfileBody {
  email: string;
  name: string | null;
  avatarUrl: string | null;
}

describe('Users (e2e)', () => {
  let app: INestApplication<App>;
  let accessToken: string;
  let email: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    email = `users-e2e-${randomUUID()}@example.com`;
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, password: 'correct-horse-battery-staple' })
      .expect(201);
    accessToken = (response.body as { accessToken: string }).accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /users/me', () => {
    it('returns the profile of the authenticated user', async () => {
      const response = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const body = response.body as unknown as ProfileBody;
      expect(body).toEqual({ email, name: null, avatarUrl: null });
    });

    it('rejects a request without an access token', async () => {
      await request(app.getHttpServer()).get('/users/me').expect(401);
    });
  });

  describe('PATCH /users/me', () => {
    it('updates the name and the change is visible in the next GET', async () => {
      const updateResponse = await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Грейс Хоппер' })
        .expect(200);

      expect(updateResponse.body as unknown as ProfileBody).toEqual({
        email,
        name: 'Грейс Хоппер',
        avatarUrl: null,
      });

      const getResponse = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect((getResponse.body as unknown as ProfileBody).name).toBe('Грейс Хоппер');
    });

    it.each([{ name: '' }, { name: '   ' }, {}, { name: 'я'.repeat(101) }])(
      'rejects an invalid payload (%p)',
      async (body) => {
        await request(app.getHttpServer())
          .patch('/users/me')
          .set('Authorization', `Bearer ${accessToken}`)
          .send(body)
          .expect(400);
      },
    );

    it('trims surrounding whitespace before storing the name', async () => {
      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: '  Ада Лавлейс  ' })
        .expect(200);

      const getResponse = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect((getResponse.body as unknown as ProfileBody).name).toBe('Ада Лавлейс');
    });

    it('accepts a max-length name padded with whitespace', async () => {
      const name = 'я'.repeat(100);

      const response = await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: ` ${name} ` })
        .expect(200);

      expect((response.body as unknown as ProfileBody).name).toBe(name);
    });

    it('leaves other accounts untouched', async () => {
      const otherEmail = `users-e2e-${randomUUID()}@example.com`;
      const registerResponse = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email: otherEmail, password: 'correct-horse-battery-staple' })
        .expect(201);
      const otherToken = (registerResponse.body as { accessToken: string }).accessToken;

      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', `Bearer ${otherToken}`)
        .send({ name: 'Барбара Лисков' })
        .expect(200);

      const response = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const body = response.body as unknown as ProfileBody;
      expect(body.email).toBe(email);
      expect(body.name).not.toBe('Барбара Лисков');
    });

    it('rejects a request without an access token', async () => {
      await request(app.getHttpServer())
        .patch('/users/me')
        .send({ name: 'Грейс Хоппер' })
        .expect(401);
    });

    it('rejects a request with an invalid access token', async () => {
      await request(app.getHttpServer())
        .patch('/users/me')
        .set('Authorization', 'Bearer not-a-real-token')
        .send({ name: 'Грейс Хоппер' })
        .expect(401);
    });
  });
});
