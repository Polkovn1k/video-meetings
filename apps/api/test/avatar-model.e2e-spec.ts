import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Avatar model (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let userId: string;

  const createUser = async () => {
    const user = await prisma.user.create({
      data: {
        id: randomUUID(),
        email: `avatar-model-e2e-${randomUUID()}@example.com`,
        passwordHash: 'not-a-real-hash',
      },
    });

    return user.id;
  };

  const avatarData = (ownerId: string) => ({
    id: randomUUID(),
    userId: ownerId,
    originalName: 'avatar.png',
    mimeType: 'image/png',
    sizeBytes: 1024,
    storagePath: `avatars/${ownerId}/${randomUUID()}.png`,
  });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    userId = await createUser();
  });

  afterAll(async () => {
    await app.close();
  });

  it('stores an avatar with its file metadata for a user', async () => {
    const data = avatarData(userId);

    const created = await prisma.avatar.create({ data });

    expect(created).toEqual(
      expect.objectContaining({
        id: data.id,
        userId,
        originalName: 'avatar.png',
        mimeType: 'image/png',
        sizeBytes: 1024,
        storagePath: data.storagePath,
      }),
    );
    expect(created.createdAt).toBeInstanceOf(Date);
    expect(created.updatedAt).toBeInstanceOf(Date);
  });

  it('allows at most one avatar per user', async () => {
    await prisma.avatar.create({ data: avatarData(userId) });

    await expect(prisma.avatar.create({ data: avatarData(userId) })).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('exposes the avatar through the user relation', async () => {
    const data = avatarData(userId);
    await prisma.avatar.create({ data });

    const user = await prisma.user.findUnique({ where: { id: userId }, include: { avatar: true } });

    expect(user?.avatar?.id).toBe(data.id);
  });

  it('deletes the avatar together with its user', async () => {
    const data = avatarData(userId);
    await prisma.avatar.create({ data });

    await prisma.user.delete({ where: { id: userId } });

    expect(await prisma.avatar.findUnique({ where: { id: data.id } })).toBeNull();
  });

  it('rejects an avatar for an unknown user', async () => {
    await expect(prisma.avatar.create({ data: avatarData(randomUUID()) })).rejects.toBeInstanceOf(
      Prisma.PrismaClientKnownRequestError,
    );
  });
});
