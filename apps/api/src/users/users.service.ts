import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { EventPublisher } from '@nestjs/cqrs';
import { randomUUID } from 'crypto';
import { User } from './domain/user.entity';
import { UserAlreadyExistsError } from './domain/user-already-exists.error';
import { USERS_REPOSITORY } from './domain/users.repository';
import type { UsersRepository } from './domain/users.repository';

@Injectable()
export class UsersService {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly usersRepository: UsersRepository,
    private readonly eventPublisher: EventPublisher,
  ) {}

  async register(email: string, password: string): Promise<User> {
    const existingUser = await this.usersRepository.findByEmail(email);
    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const user = this.eventPublisher.mergeObjectContext(
      await User.register(randomUUID(), email, password),
    );

    try {
      await this.usersRepository.create(user);
    } catch (error) {
      if (error instanceof UserAlreadyExistsError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }

    user.commit();
    return user;
  }

  findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findByEmail(email);
  }
}
