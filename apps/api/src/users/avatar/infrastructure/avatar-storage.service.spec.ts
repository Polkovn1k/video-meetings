import { ConfigService } from '@nestjs/config';
import { mkdir, rename, unlink } from 'fs/promises';
import { join, resolve } from 'path';
import { AvatarStorageService } from './avatar-storage.service';

jest.mock('fs/promises');

describe('AvatarStorageService', () => {
  const uploadRoot = resolve('./uploads');
  let service: AvatarStorageService;

  beforeEach(() => {
    jest.clearAllMocks();
    const configService = {
      get: jest.fn().mockReturnValue('./uploads'),
    } as unknown as ConfigService;
    service = new AvatarStorageService(configService);
  });

  describe('replaceAvatarFile', () => {
    it('moves the tmp file into a per-user avatar namespace and returns the relative path', async () => {
      const relativePath = await service.replaceAvatarFile(
        'user-1',
        'avatar-1',
        '/tmp/upload-abc',
        'photo.png',
      );

      expect(relativePath).toBe(join('avatars', 'user-1', 'avatar-1.png'));
      expect(mkdir).toHaveBeenCalledWith(join(uploadRoot, 'avatars', 'user-1'), {
        recursive: true,
      });
      expect(rename).toHaveBeenCalledWith('/tmp/upload-abc', join(uploadRoot, relativePath));
      expect(unlink).not.toHaveBeenCalled();
    });
  });

  describe('deleteTmpFile', () => {
    it('unlinks the tmp file', async () => {
      await service.deleteTmpFile('/tmp/upload-abc');

      expect(unlink).toHaveBeenCalledWith('/tmp/upload-abc');
    });

    it('swallows ENOENT', async () => {
      (unlink as jest.Mock).mockRejectedValueOnce(
        Object.assign(new Error('missing'), { code: 'ENOENT' }),
      );

      await expect(service.deleteTmpFile('/tmp/upload-abc')).resolves.toBeUndefined();
    });
  });

  describe('resolveAbsolutePath', () => {
    it('joins the storage path onto the upload root', () => {
      const storagePath = join('avatars', 'user-1', 'avatar-1.png');

      expect(service.resolveAbsolutePath(storagePath)).toBe(join(uploadRoot, storagePath));
    });
  });

  describe('deleteFile', () => {
    it('unlinks the resolved absolute path', async () => {
      const storagePath = join('avatars', 'user-1', 'avatar-1.png');

      await service.deleteFile(storagePath);

      expect(unlink).toHaveBeenCalledWith(join(uploadRoot, storagePath));
    });

    it('swallows ENOENT', async () => {
      (unlink as jest.Mock).mockRejectedValueOnce(
        Object.assign(new Error('missing'), { code: 'ENOENT' }),
      );

      await expect(service.deleteFile('avatars/user-1/avatar-1.png')).resolves.toBeUndefined();
    });
  });
});
