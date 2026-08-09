import { NotFoundException } from '@nestjs/common';
import { AvatarReadRepository } from '../../domain/avatar-read.repository';
import { AvatarStorageService } from '../../infrastructure/avatar-storage.service';
import { GetAvatarFileQuery } from '../get-avatar-file.query';
import { GetAvatarFileHandler } from './get-avatar-file.handler';

describe('GetAvatarFileHandler', () => {
  let findByUserId: jest.MockedFunction<AvatarReadRepository['findByUserId']>;
  let resolveAbsolutePath: jest.MockedFunction<AvatarStorageService['resolveAbsolutePath']>;
  let handler: GetAvatarFileHandler;

  beforeEach(() => {
    findByUserId = jest.fn();
    resolveAbsolutePath = jest.fn();
    const avatarReadRepository: AvatarReadRepository = { findByUserId };
    const avatarStorageService = { resolveAbsolutePath } as unknown as AvatarStorageService;
    handler = new GetAvatarFileHandler(avatarReadRepository, avatarStorageService);
  });

  it('returns the download descriptor for the stored avatar', async () => {
    findByUserId.mockResolvedValue({
      id: 'avatar-1',
      userId: 'user-1',
      originalName: 'photo.png',
      mimeType: 'image/png',
      sizeBytes: 1024,
      storagePath: 'avatars/user-1/avatar-1.png',
    });
    resolveAbsolutePath.mockReturnValue('/data/uploads/avatars/user-1/avatar-1.png');

    await expect(handler.execute(new GetAvatarFileQuery('user-1'))).resolves.toEqual({
      absolutePath: '/data/uploads/avatars/user-1/avatar-1.png',
      originalName: 'photo.png',
      mimeType: 'image/png',
    });
    expect(resolveAbsolutePath).toHaveBeenCalledWith('avatars/user-1/avatar-1.png');
  });

  it('fails when the user has no avatar', async () => {
    findByUserId.mockResolvedValue(null);

    await expect(handler.execute(new GetAvatarFileQuery('user-1'))).rejects.toThrow(
      NotFoundException,
    );
  });
});
