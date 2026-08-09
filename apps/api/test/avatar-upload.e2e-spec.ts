import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { randomUUID } from 'crypto';
import { readdir, rm } from 'fs/promises';
import { resolve } from 'path';
import { AppModule } from './../src/app.module';

interface ProfileBody {
  email: string;
  name: string | null;
  avatarUrl: string | null;
}

const uploadRoot = resolve(__dirname, '../.uploads-e2e');

function uniqueEmail(): string {
  return `avatar-upload-e2e-${randomUUID()}@example.com`;
}

describe('Avatar upload (e2e)', () => {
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
    await rm(resolve(uploadRoot, 'avatars'), { recursive: true, force: true });
  });

  async function registerAndGetToken(): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: uniqueEmail(), password: 'correct-horse-battery-staple' })
      .expect(201);

    return (response.body as { accessToken: string }).accessToken;
  }

  async function avatarFilesOnDisk(userId: string): Promise<string[]> {
    try {
      return await readdir(resolve(uploadRoot, 'avatars', userId));
    } catch {
      return [];
    }
  }

  function userIdFromToken(token: string): string {
    const payload = token.split('.')[1];
    const decoded = JSON.parse(Buffer.from(payload, 'base64').toString('utf8')) as { sub: string };
    return decoded.sub;
  }

  describe('POST /users/me/avatar', () => {
    it('rejects requests without an access token', async () => {
      await request(app.getHttpServer())
        .post('/users/me/avatar')
        .attach('avatar', Buffer.from('fake-image'), {
          filename: 'avatar.png',
          contentType: 'image/png',
        })
        .expect(401);
    });

    it('uploads a valid avatar and it can be retrieved afterwards', async () => {
      const token = await registerAndGetToken();

      const uploadResponse = await request(app.getHttpServer())
        .post('/users/me/avatar')
        .set('Authorization', `Bearer ${token}`)
        .attach('avatar', Buffer.from('fake-png-bytes'), {
          filename: 'avatar.png',
          contentType: 'image/png',
        })
        .expect(201);

      const profile = uploadResponse.body as ProfileBody;
      expect(profile.avatarUrl).not.toBeNull();

      const meResponse = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect((meResponse.body as ProfileBody).avatarUrl).not.toBeNull();

      const downloadResponse = await request(app.getHttpServer())
        .get('/users/me/avatar')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(downloadResponse.headers['content-type']).toContain('image/png');
      expect(downloadResponse.headers['content-disposition']).toContain('avatar.png');
      expect(downloadResponse.body).toEqual(Buffer.from('fake-png-bytes'));
    });

    it('replaces the previous avatar file on re-upload, leaving only the new file on disk', async () => {
      const token = await registerAndGetToken();
      const userId = userIdFromToken(token);

      await request(app.getHttpServer())
        .post('/users/me/avatar')
        .set('Authorization', `Bearer ${token}`)
        .attach('avatar', Buffer.from('first-avatar'), {
          filename: 'first.png',
          contentType: 'image/png',
        })
        .expect(201);

      const filesAfterFirst = await avatarFilesOnDisk(userId);
      expect(filesAfterFirst).toHaveLength(1);

      await request(app.getHttpServer())
        .post('/users/me/avatar')
        .set('Authorization', `Bearer ${token}`)
        .attach('avatar', Buffer.from('second-avatar'), {
          filename: 'second.webp',
          contentType: 'image/webp',
        })
        .expect(201);

      const filesAfterSecond = await avatarFilesOnDisk(userId);
      expect(filesAfterSecond).toHaveLength(1);
      expect(filesAfterSecond[0]).not.toBe(filesAfterFirst[0]);

      const downloadResponse = await request(app.getHttpServer())
        .get('/users/me/avatar')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(downloadResponse.body).toEqual(Buffer.from('second-avatar'));
      expect(downloadResponse.headers['content-disposition']).toContain('second.webp');
    });

    it('rejects an unsupported file format and does not change the existing avatar', async () => {
      const token = await registerAndGetToken();

      const response = await request(app.getHttpServer())
        .post('/users/me/avatar')
        .set('Authorization', `Bearer ${token}`)
        .attach('avatar', Buffer.from('not-an-image'), {
          filename: 'document.pdf',
          contentType: 'application/pdf',
        })
        .expect(400);

      expect((response.body as { message: string }).message).toContain('Unsupported file type');

      await request(app.getHttpServer())
        .get('/users/me/avatar')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });

    it('rejects a file exceeding the maximum allowed size with a clear error', async () => {
      const token = await registerAndGetToken();
      const oversizedBuffer = Buffer.alloc(6 * 1024 * 1024, 'a');

      const response = await request(app.getHttpServer())
        .post('/users/me/avatar')
        .set('Authorization', `Bearer ${token}`)
        .attach('avatar', oversizedBuffer, { filename: 'big.png', contentType: 'image/png' })
        .expect(413);

      expect((response.body as { message: string }).message).toContain('maximum allowed size');

      await request(app.getHttpServer())
        .get('/users/me/avatar')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });

    it('rejects a request with no file field', async () => {
      const token = await registerAndGetToken();

      const response = await request(app.getHttpServer())
        .post('/users/me/avatar')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);

      expect((response.body as { message: string }).message).toBe('Avatar file is required');
    });
  });

  describe('GET /users/me/avatar', () => {
    it('rejects requests without an access token', async () => {
      await request(app.getHttpServer()).get('/users/me/avatar').expect(401);
    });

    it('returns 404 when the user has no avatar', async () => {
      const token = await registerAndGetToken();

      await request(app.getHttpServer())
        .get('/users/me/avatar')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });
  });
});
