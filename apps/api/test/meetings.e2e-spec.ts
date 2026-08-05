import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { randomUUID } from 'crypto';
import { AppModule } from './../src/app.module';

interface MeetingResponseBody {
  id: string;
  title: string;
  date: string;
  participants: string[];
}

function uniqueEmail(): string {
  return `meetings-e2e-${randomUUID()}@example.com`;
}

describe('Meetings (e2e)', () => {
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

  async function registerAndGetToken(): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: uniqueEmail(), password: 'correct-horse-battery-staple' })
      .expect(201);

    return (response.body as { accessToken: string }).accessToken;
  }

  function validMeetingPayload(overrides: Record<string, unknown> = {}) {
    return {
      title: 'Sprint planning',
      date: '2026-09-01T10:00:00.000Z',
      participants: ['alice@example.com', 'bob@example.com'],
      ...overrides,
    };
  }

  describe('POST /meetings', () => {
    it('rejects requests without an access token', async () => {
      await request(app.getHttpServer()).post('/meetings').send(validMeetingPayload()).expect(401);
    });

    it('creates a new meeting for the authenticated user', async () => {
      const token = await registerAndGetToken();
      const payload = validMeetingPayload();

      const response = await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .send(payload)
        .expect(201);

      const body = response.body as unknown as MeetingResponseBody;
      expect(typeof body.id).toBe('string');
      expect(body.title).toBe(payload.title);
      expect(new Date(body.date).toISOString()).toBe(payload.date);
      expect(body.participants).toEqual(payload.participants);
    });

    it('rejects a missing title', async () => {
      const token = await registerAndGetToken();

      await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .send(validMeetingPayload({ title: undefined }))
        .expect(400);
    });

    it('rejects a missing date', async () => {
      const token = await registerAndGetToken();

      await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .send(validMeetingPayload({ date: undefined }))
        .expect(400);
    });

    it('rejects an invalid date', async () => {
      const token = await registerAndGetToken();

      await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .send(validMeetingPayload({ date: 'not-a-date' }))
        .expect(400);
    });

    it('rejects participants that are not valid emails', async () => {
      const token = await registerAndGetToken();

      await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .send(validMeetingPayload({ participants: ['not-an-email'] }))
        .expect(400);
    });

    it('rejects a participants field that is not an array', async () => {
      const token = await registerAndGetToken();

      await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .send(validMeetingPayload({ participants: 'alice@example.com' }))
        .expect(400);
    });

    it('rejects a meeting date in the past (domain invariant)', async () => {
      const token = await registerAndGetToken();

      await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .send(validMeetingPayload({ date: '2020-01-01T10:00:00.000Z' }))
        .expect(400);
    });

    it('rejects an empty participants list (domain invariant)', async () => {
      const token = await registerAndGetToken();

      await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .send(validMeetingPayload({ participants: [] }))
        .expect(400);
    });
  });

  describe('GET /meetings', () => {
    it('rejects requests without an access token', async () => {
      await request(app.getHttpServer()).get('/meetings').expect(401);
    });

    it('returns an empty list for a user with no meetings', async () => {
      const token = await registerAndGetToken();

      const response = await request(app.getHttpServer())
        .get('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toEqual([]);
    });

    it('returns only the meetings created by the current user', async () => {
      const ownerToken = await registerAndGetToken();
      const otherToken = await registerAndGetToken();

      const ownedPayload = validMeetingPayload({ title: 'Owned meeting' });
      const otherPayload = validMeetingPayload({ title: "Other user's meeting" });

      await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send(ownedPayload)
        .expect(201);

      await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${otherToken}`)
        .send(otherPayload)
        .expect(201);

      const response = await request(app.getHttpServer())
        .get('/meetings')
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      const body = response.body as MeetingResponseBody[];
      expect(body).toHaveLength(1);
      expect(body[0].title).toBe(ownedPayload.title);
    });

    it('returns meetings ordered by date descending', async () => {
      const token = await registerAndGetToken();

      await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .send(validMeetingPayload({ title: 'Earliest', date: '2030-01-01T10:00:00.000Z' }))
        .expect(201);

      await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .send(validMeetingPayload({ title: 'Latest', date: '2030-12-01T10:00:00.000Z' }))
        .expect(201);

      await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .send(validMeetingPayload({ title: 'Middle', date: '2030-06-01T10:00:00.000Z' }))
        .expect(201);

      const response = await request(app.getHttpServer())
        .get('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const body = response.body as MeetingResponseBody[];
      expect(body.map((meeting) => meeting.title)).toEqual(['Latest', 'Middle', 'Earliest']);
    });

    it('respects the limit query param', async () => {
      const token = await registerAndGetToken();

      for (const [title, date] of [
        ['Earliest', '2030-01-01T10:00:00.000Z'],
        ['Middle', '2030-06-01T10:00:00.000Z'],
        ['Latest', '2030-12-01T10:00:00.000Z'],
      ]) {
        await request(app.getHttpServer())
          .post('/meetings')
          .set('Authorization', `Bearer ${token}`)
          .send(validMeetingPayload({ title, date }))
          .expect(201);
      }

      const response = await request(app.getHttpServer())
        .get('/meetings?limit=2')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const body = response.body as MeetingResponseBody[];
      expect(body.map((meeting) => meeting.title)).toEqual(['Latest', 'Middle']);
    });

    it('rejects an invalid limit query param', async () => {
      const token = await registerAndGetToken();

      await request(app.getHttpServer())
        .get('/meetings?limit=not-a-number')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);
    });
  });

  describe('GET /meetings/:id', () => {
    it('rejects requests without an access token', async () => {
      await request(app.getHttpServer()).get(`/meetings/${randomUUID()}`).expect(401);
    });

    it('returns 404 for a meeting that does not exist', async () => {
      const token = await registerAndGetToken();

      await request(app.getHttpServer())
        .get(`/meetings/${randomUUID()}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });

    it('returns the meeting when it belongs to the current user', async () => {
      const token = await registerAndGetToken();
      const payload = validMeetingPayload();

      const createResponse = await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${token}`)
        .send(payload)
        .expect(201);

      const { id } = createResponse.body as MeetingResponseBody;

      const response = await request(app.getHttpServer())
        .get(`/meetings/${id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const body = response.body as MeetingResponseBody;
      expect(body.id).toBe(id);
      expect(body.title).toBe(payload.title);
      expect(body.participants).toEqual(payload.participants);
    });

    it('returns 404 for a meeting that belongs to another user', async () => {
      const ownerToken = await registerAndGetToken();
      const otherToken = await registerAndGetToken();

      const createResponse = await request(app.getHttpServer())
        .post('/meetings')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send(validMeetingPayload())
        .expect(201);

      const { id } = createResponse.body as MeetingResponseBody;

      await request(app.getHttpServer())
        .get(`/meetings/${id}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(404);
    });
  });
});
