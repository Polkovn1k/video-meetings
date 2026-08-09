import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { User } from '../domain/user.entity';
import { UserAlreadyExistsError } from '../domain/user-already-exists.error';
import { UsersRepository } from '../domain/users.repository';

const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';

@Injectable()
export class PrismaUsersRepository implements UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({ where: { email } });
    return record ? User.fromPersistence(record) : null;
  }

  async findById(id: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({ where: { id } });
    return record ? User.fromPersistence(record) : null;
  }

  async updateName(id: string, name: string | null): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: { name } });
  }

  async create(user: User): Promise<void> {
    try {
      await this.prisma.user.create({ data: user.toPersistence() });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === UNIQUE_CONSTRAINT_VIOLATION
      ) {
        throw new UserAlreadyExistsError('Email is already registered');
      }
      throw error;
    }
  }
}
