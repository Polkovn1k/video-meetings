import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AvatarReadRepository } from '../../avatar/domain/avatar-read.repository';
import { User } from '../../domain/user.entity';
import { UsersRepository } from '../../domain/users.repository';
import { UpdateProfileNameCommand } from '../update-profile-name.command';
import { UpdateProfileNameHandler } from './update-profile-name.handler';

describe('UpdateProfileNameHandler', () => {
  let findById: jest.MockedFunction<UsersRepository['findById']>;
  let updateName: jest.MockedFunction<UsersRepository['updateName']>;
  let findByUserId: jest.MockedFunction<AvatarReadRepository['findByUserId']>;
  let handler: UpdateProfileNameHandler;

  beforeEach(() => {
    findById = jest.fn();
    updateName = jest.fn();
    findByUserId = jest.fn().mockResolvedValue(null);
    const usersRepository: UsersRepository = {
      findByEmail: jest.fn(),
      findById,
      create: jest.fn(),
      updateName,
    };
    const avatarReadRepository: AvatarReadRepository = { findByUserId };
    handler = new UpdateProfileNameHandler(usersRepository, avatarReadRepository);
  });

  function existingUser(): User {
    return User.fromPersistence({
      id: 'user-1',
      email: 'user@example.com',
      passwordHash: 'hashed',
      name: null,
    });
  }

  it('persists the trimmed name and returns the updated profile', async () => {
    findById.mockResolvedValue(existingUser());

    await expect(
      handler.execute(new UpdateProfileNameCommand('user-1', '  Грейс Хоппер  ')),
    ).resolves.toEqual({
      email: 'user@example.com',
      name: 'Грейс Хоппер',
      avatarUrl: null,
    });
    expect(updateName).toHaveBeenCalledWith('user-1', 'Грейс Хоппер');
  });

  it('rejects a blank name without touching persistence', async () => {
    findById.mockResolvedValue(existingUser());

    await expect(handler.execute(new UpdateProfileNameCommand('user-1', '   '))).rejects.toThrow(
      BadRequestException,
    );
    expect(updateName).not.toHaveBeenCalled();
  });

  it('fails when the user no longer exists', async () => {
    findById.mockResolvedValue(null);

    await expect(
      handler.execute(new UpdateProfileNameCommand('user-1', 'Грейс Хоппер')),
    ).rejects.toThrow(NotFoundException);
  });
});
