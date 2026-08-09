import { NotFoundException } from '@nestjs/common';
import { AvatarReadRepository } from '../../avatar/domain/avatar-read.repository';
import { AvatarProjection } from '../../avatar/read-model/avatar-projection';
import { User } from '../../domain/user.entity';
import { UsersRepository } from '../../domain/users.repository';
import { GetProfileQuery } from '../get-profile.query';
import { GetProfileHandler } from './get-profile.handler';

describe('GetProfileHandler', () => {
  let findById: jest.MockedFunction<UsersRepository['findById']>;
  let findByUserId: jest.MockedFunction<AvatarReadRepository['findByUserId']>;
  let handler: GetProfileHandler;

  beforeEach(() => {
    findById = jest.fn();
    findByUserId = jest.fn().mockResolvedValue(null);
    const usersRepository: UsersRepository = {
      findByEmail: jest.fn(),
      findById,
      create: jest.fn(),
      updateName: jest.fn(),
    };
    const avatarReadRepository: AvatarReadRepository = { findByUserId };
    handler = new GetProfileHandler(usersRepository, avatarReadRepository);
  });

  it('returns the profile of the current user', async () => {
    findById.mockResolvedValue(
      User.fromPersistence({
        id: 'user-1',
        email: 'user@example.com',
        passwordHash: 'hashed',
        name: 'Ада Лавлейс',
      }),
    );

    await expect(handler.execute(new GetProfileQuery('user-1'))).resolves.toEqual({
      email: 'user@example.com',
      name: 'Ада Лавлейс',
      avatarUrl: null,
    });
    expect(findById).toHaveBeenCalledWith('user-1');
  });

  it('includes the avatar URL when the user has an avatar', async () => {
    findById.mockResolvedValue(
      User.fromPersistence({
        id: 'user-1',
        email: 'user@example.com',
        passwordHash: 'hashed',
        name: null,
      }),
    );
    findByUserId.mockResolvedValue({
      id: 'avatar-1',
      userId: 'user-1',
      originalName: 'photo.png',
      mimeType: 'image/png',
      sizeBytes: 1024,
      storagePath: 'avatars/user-1/avatar-1.png',
    } satisfies AvatarProjection);

    await expect(handler.execute(new GetProfileQuery('user-1'))).resolves.toEqual({
      email: 'user@example.com',
      name: null,
      avatarUrl: '/users/me/avatar',
    });
  });

  it('fails when the user no longer exists', async () => {
    findById.mockResolvedValue(null);

    await expect(handler.execute(new GetProfileQuery('user-1'))).rejects.toThrow(NotFoundException);
  });
});
