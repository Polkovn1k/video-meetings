import { NotFoundException } from '@nestjs/common';
import { AvatarReadRepository } from '../../domain/avatar-read.repository';
import { AvatarWriteRepository } from '../../domain/avatar-write.repository';
import { AvatarStorageService } from '../../infrastructure/avatar-storage.service';
import { AvatarProjection } from '../../read-model/avatar-projection';
import { User } from '../../../domain/user.entity';
import { UsersRepository } from '../../../domain/users.repository';
import { UploadAvatarCommand } from '../upload-avatar.command';
import { UploadAvatarHandler } from './upload-avatar.handler';

describe('UploadAvatarHandler', () => {
  let findById: jest.MockedFunction<UsersRepository['findById']>;
  let findByUserId: jest.MockedFunction<AvatarReadRepository['findByUserId']>;
  let upsert: jest.MockedFunction<AvatarWriteRepository['upsert']>;
  let replaceAvatarFile: jest.MockedFunction<AvatarStorageService['replaceAvatarFile']>;
  let deleteTmpFile: jest.MockedFunction<AvatarStorageService['deleteTmpFile']>;
  let deleteFile: jest.MockedFunction<AvatarStorageService['deleteFile']>;
  let handler: UploadAvatarHandler;

  beforeEach(() => {
    findById = jest.fn();
    findByUserId = jest.fn();
    upsert = jest.fn();
    replaceAvatarFile = jest.fn();
    deleteTmpFile = jest.fn();
    deleteFile = jest.fn();

    const usersRepository: UsersRepository = {
      findByEmail: jest.fn(),
      findById,
      create: jest.fn(),
      updateName: jest.fn(),
    };
    const avatarReadRepository: AvatarReadRepository = { findByUserId };
    const avatarWriteRepository: AvatarWriteRepository = { upsert };
    const avatarStorageService = {
      replaceAvatarFile,
      deleteTmpFile,
      deleteFile,
    } as unknown as AvatarStorageService;

    handler = new UploadAvatarHandler(
      usersRepository,
      avatarReadRepository,
      avatarWriteRepository,
      avatarStorageService,
    );
  });

  function existingUser(): User {
    return User.fromPersistence({
      id: 'user-1',
      email: 'user@example.com',
      passwordHash: 'hashed',
      name: 'Ада Лавлейс',
    });
  }

  it('stores a new avatar and returns the updated profile', async () => {
    findById.mockResolvedValue(existingUser());
    findByUserId.mockResolvedValue(null);
    replaceAvatarFile.mockResolvedValue('avatars/user-1/new-id.png');
    upsert.mockResolvedValue({} as AvatarProjection);

    const result = await handler.execute(
      new UploadAvatarCommand('user-1', '/tmp/upload-abc', 'photo.png', 'image/png', 1024),
    );

    expect(result).toEqual({
      email: 'user@example.com',
      name: 'Ада Лавлейс',
      avatarUrl: '/users/me/avatar',
    });
    expect(replaceAvatarFile).toHaveBeenCalledWith(
      'user-1',
      expect.any(String),
      '/tmp/upload-abc',
      'photo.png',
    );
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        originalName: 'photo.png',
        mimeType: 'image/png',
        sizeBytes: 1024,
        storagePath: 'avatars/user-1/new-id.png',
      }),
    );
    expect(deleteFile).not.toHaveBeenCalled();
  });

  it('replaces an existing avatar, deleting the old file only after the new one is persisted', async () => {
    findById.mockResolvedValue(existingUser());
    findByUserId.mockResolvedValue({
      id: 'avatar-old',
      userId: 'user-1',
      originalName: 'old.png',
      mimeType: 'image/png',
      sizeBytes: 512,
      storagePath: 'avatars/user-1/avatar-old.png',
    });
    replaceAvatarFile.mockResolvedValue('avatars/user-1/new-id.png');
    const callOrder: string[] = [];
    upsert.mockImplementation(() => {
      callOrder.push('upsert');
      return Promise.resolve({} as AvatarProjection);
    });
    deleteFile.mockImplementation(() => {
      callOrder.push('deleteFile');
      return Promise.resolve();
    });

    await handler.execute(
      new UploadAvatarCommand('user-1', '/tmp/upload-abc', 'photo.png', 'image/png', 1024),
    );

    expect(deleteFile).toHaveBeenCalledWith('avatars/user-1/avatar-old.png');
    expect(callOrder).toEqual(['upsert', 'deleteFile']);
  });

  it('deletes the tmp file and fails when the user no longer exists', async () => {
    findById.mockResolvedValue(null);

    await expect(
      handler.execute(
        new UploadAvatarCommand('user-1', '/tmp/upload-abc', 'photo.png', 'image/png', 1024),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(deleteTmpFile).toHaveBeenCalledWith('/tmp/upload-abc');
    expect(replaceAvatarFile).not.toHaveBeenCalled();
  });
});
