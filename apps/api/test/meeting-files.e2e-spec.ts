import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { randomUUID } from 'crypto';
import { readdir, rm } from 'fs/promises';
import { join, resolve } from 'path';
import { AppModule } from './../src/app.module';

interface MeetingResponseBody {
  id: string;
}

interface MeetingFileResponseBody {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

const uploadRoot = resolve(__dirname, '../.uploads-e2e');
const tmpDir = join(uploadRoot, 'tmp');

function uniqueEmail(): string {
  return `meeting-files-e2e-${randomUUID()}@example.com`;
}

describe('Meeting files (e2e)', () => {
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
    await rm(uploadRoot, { recursive: true, force: true });
  });

  async function registerAndGetToken(): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: uniqueEmail(), password: 'correct-horse-battery-staple' })
      .expect(201);

    return (response.body as { accessToken: string }).accessToken;
  }

  async function createMeeting(token: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/meetings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Sprint planning',
        date: '2030-09-01T10:00:00.000Z',
        participants: ['alice@example.com'],
      })
      .expect(201);

    return (response.body as MeetingResponseBody).id;
  }

  async function tmpDirFileCount(): Promise<number> {
    try {
      const entries = await readdir(tmpDir);
      return entries.length;
    } catch {
      return 0;
    }
  }

  describe('POST /meetings/:id/files', () => {
    it('rejects requests without an access token', async () => {
      await request(app.getHttpServer())
        .post(`/meetings/${randomUUID()}/files`)
        .attach('file', Buffer.from('hello'), 'notes.txt')
        .expect(401);
    });

    it('uploads a valid file and it appears in the list', async () => {
      const token = await registerAndGetToken();
      const meetingId = await createMeeting(token);

      const uploadResponse = await request(app.getHttpServer())
        .post(`/meetings/${meetingId}/files`)
        .set('Authorization', `Bearer ${token}`)
        .attach('file', Buffer.from('hello world'), {
          filename: 'notes.txt',
          contentType: 'text/plain',
        })
        .expect(201);

      const uploaded = uploadResponse.body as MeetingFileResponseBody;
      expect(uploaded.name).toBe('notes.txt');
      expect(uploaded.mimeType).toBe('text/plain');
      expect(uploaded.sizeBytes).toBe(Buffer.byteLength('hello world'));

      const listResponse = await request(app.getHttpServer())
        .get(`/meetings/${meetingId}/files`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const files = listResponse.body as MeetingFileResponseBody[];
      expect(files).toHaveLength(1);
      expect(files[0].id).toBe(uploaded.id);
      expect(files[0].name).toBe('notes.txt');
      expect(typeof files[0].uploadedAt).toBe('string');
    });

    it('rejects an unsupported file format and does not create a DB record or a file on disk', async () => {
      const token = await registerAndGetToken();
      const meetingId = await createMeeting(token);
      const tmpCountBefore = await tmpDirFileCount();

      await request(app.getHttpServer())
        .post(`/meetings/${meetingId}/files`)
        .set('Authorization', `Bearer ${token}`)
        .attach('file', Buffer.from('binary'), {
          filename: 'malware.exe',
          contentType: 'application/x-msdownload',
        })
        .expect(400);

      const listResponse = await request(app.getHttpServer())
        .get(`/meetings/${meetingId}/files`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(listResponse.body).toEqual([]);
      await expect(readdir(join(uploadRoot, 'meetings', meetingId))).rejects.toThrow();
      expect(await tmpDirFileCount()).toBe(tmpCountBefore);
    });

    it('rejects a file exceeding the maximum allowed size', async () => {
      const token = await registerAndGetToken();
      const meetingId = await createMeeting(token);

      const oversizedBuffer = Buffer.alloc(6 * 1024 * 1024, 'a');

      const response = await request(app.getHttpServer())
        .post(`/meetings/${meetingId}/files`)
        .set('Authorization', `Bearer ${token}`)
        .attach('file', oversizedBuffer, { filename: 'big.txt', contentType: 'text/plain' })
        .expect(413);

      expect((response.body as { message: string }).message).toContain('maximum allowed size');

      const listResponse = await request(app.getHttpServer())
        .get(`/meetings/${meetingId}/files`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(listResponse.body).toEqual([]);
    });

    it('rejects a request with no file field', async () => {
      const token = await registerAndGetToken();
      const meetingId = await createMeeting(token);

      const response = await request(app.getHttpServer())
        .post(`/meetings/${meetingId}/files`)
        .set('Authorization', `Bearer ${token}`)
        .expect(400);

      expect((response.body as { message: string }).message).toBe('File is required');
    });

    it('returns 404 when uploading to a meeting owned by another user', async () => {
      const ownerToken = await registerAndGetToken();
      const otherToken = await registerAndGetToken();
      const meetingId = await createMeeting(ownerToken);

      await request(app.getHttpServer())
        .post(`/meetings/${meetingId}/files`)
        .set('Authorization', `Bearer ${otherToken}`)
        .attach('file', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' })
        .expect(404);
    });

    it('returns 404 when uploading to a meeting that does not exist', async () => {
      const token = await registerAndGetToken();

      await request(app.getHttpServer())
        .post(`/meetings/${randomUUID()}/files`)
        .set('Authorization', `Bearer ${token}`)
        .attach('file', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' })
        .expect(404);
    });
  });

  describe('GET /meetings/:id/files', () => {
    it('rejects requests without an access token', async () => {
      await request(app.getHttpServer()).get(`/meetings/${randomUUID()}/files`).expect(401);
    });

    it('returns an empty list for a meeting with no files', async () => {
      const token = await registerAndGetToken();
      const meetingId = await createMeeting(token);

      const response = await request(app.getHttpServer())
        .get(`/meetings/${meetingId}/files`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toEqual([]);
    });

    it('returns 404 for the file list of a meeting owned by another user', async () => {
      const ownerToken = await registerAndGetToken();
      const otherToken = await registerAndGetToken();
      const meetingId = await createMeeting(ownerToken);

      await request(app.getHttpServer())
        .get(`/meetings/${meetingId}/files`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(404);
    });
  });

  async function uploadFile(token: string, meetingId: string): Promise<MeetingFileResponseBody> {
    const response = await request(app.getHttpServer())
      .post(`/meetings/${meetingId}/files`)
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('hello world'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      })
      .expect(201);

    return response.body as MeetingFileResponseBody;
  }

  describe('GET /meetings/:id/files/:fileId', () => {
    it('rejects requests without an access token', async () => {
      await request(app.getHttpServer())
        .get(`/meetings/${randomUUID()}/files/${randomUUID()}`)
        .expect(401);
    });

    it('downloads a file with the correct name and content', async () => {
      const token = await registerAndGetToken();
      const meetingId = await createMeeting(token);
      const uploaded = await uploadFile(token, meetingId);

      const response = await request(app.getHttpServer())
        .get(`/meetings/${meetingId}/files/${uploaded.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.text).toBe('hello world');
      expect(response.headers['content-disposition']).toContain('notes.txt');
    });

    it('returns 404 when downloading a file that does not exist', async () => {
      const token = await registerAndGetToken();
      const meetingId = await createMeeting(token);

      await request(app.getHttpServer())
        .get(`/meetings/${meetingId}/files/${randomUUID()}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });

    it('returns 404 when downloading a file from a meeting owned by another user', async () => {
      const ownerToken = await registerAndGetToken();
      const otherToken = await registerAndGetToken();
      const meetingId = await createMeeting(ownerToken);
      const uploaded = await uploadFile(ownerToken, meetingId);

      await request(app.getHttpServer())
        .get(`/meetings/${meetingId}/files/${uploaded.id}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(404);
    });
  });

  describe('DELETE /meetings/:id/files/:fileId', () => {
    it('rejects requests without an access token', async () => {
      await request(app.getHttpServer())
        .delete(`/meetings/${randomUUID()}/files/${randomUUID()}`)
        .expect(401);
    });

    it('deletes a file from the list, the database and disk', async () => {
      const token = await registerAndGetToken();
      const meetingId = await createMeeting(token);
      const uploaded = await uploadFile(token, meetingId);

      await request(app.getHttpServer())
        .delete(`/meetings/${meetingId}/files/${uploaded.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(204);

      const listResponse = await request(app.getHttpServer())
        .get(`/meetings/${meetingId}/files`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(listResponse.body).toEqual([]);

      await request(app.getHttpServer())
        .get(`/meetings/${meetingId}/files/${uploaded.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      const entries = await readdir(join(uploadRoot, 'meetings', meetingId)).catch(() => []);
      expect(entries).toHaveLength(0);
    });

    it('handles concurrent delete requests for the same file idempotently', async () => {
      const token = await registerAndGetToken();
      const meetingId = await createMeeting(token);
      const uploaded = await uploadFile(token, meetingId);

      const [first, second] = await Promise.all([
        request(app.getHttpServer())
          .delete(`/meetings/${meetingId}/files/${uploaded.id}`)
          .set('Authorization', `Bearer ${token}`),
        request(app.getHttpServer())
          .delete(`/meetings/${meetingId}/files/${uploaded.id}`)
          .set('Authorization', `Bearer ${token}`),
      ]);

      // Whichever request loses the race gets a 404 (or a 204, if the delete
      // is treated as already-idempotent), but neither ever surfaces a 500.
      expect([first.status, second.status]).toContain(204);
      for (const status of [first.status, second.status]) {
        expect([204, 404]).toContain(status);
      }

      const listResponse = await request(app.getHttpServer())
        .get(`/meetings/${meetingId}/files`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(listResponse.body).toEqual([]);
    });

    it('returns 404 when deleting a file that does not exist', async () => {
      const token = await registerAndGetToken();
      const meetingId = await createMeeting(token);

      await request(app.getHttpServer())
        .delete(`/meetings/${meetingId}/files/${randomUUID()}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });

    it('returns 404 when deleting a file from a meeting owned by another user', async () => {
      const ownerToken = await registerAndGetToken();
      const otherToken = await registerAndGetToken();
      const meetingId = await createMeeting(ownerToken);
      const uploaded = await uploadFile(ownerToken, meetingId);

      await request(app.getHttpServer())
        .delete(`/meetings/${meetingId}/files/${uploaded.id}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(404);

      const listResponse = await request(app.getHttpServer())
        .get(`/meetings/${meetingId}/files`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);
      expect(listResponse.body).toHaveLength(1);
    });
  });
});
