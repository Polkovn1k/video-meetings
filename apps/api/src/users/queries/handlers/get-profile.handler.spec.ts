import { NotFoundException } from '@nestjs/common';
import { User } from '../../domain/user.entity';
import { UsersRepository } from '../../domain/users.repository';
import { GetProfileQuery } from '../get-profile.query';
import { GetProfileHandler } from './get-profile.handler';

describe('GetProfileHandler', () => {
  let findById: jest.MockedFunction<UsersRepository['findById']>;
  let handler: GetProfileHandler;

  beforeEach(() => {
    findById = jest.fn();
    const usersRepository: UsersRepository = {
      findByEmail: jest.fn(),
      findById,
      create: jest.fn(),
      updateName: jest.fn(),
    };
    handler = new GetProfileHandler(usersRepository);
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

  it('fails when the user no longer exists', async () => {
    findById.mockResolvedValue(null);

    await expect(handler.execute(new GetProfileQuery('user-1'))).rejects.toThrow(NotFoundException);
  });
});
