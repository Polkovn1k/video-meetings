import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { USERS_REPOSITORY } from './domain/users.repository';
import { UserRegisteredHandler } from './events/handlers/user-registered.handler';
import { PrismaUsersRepository } from './infrastructure/prisma-users.repository';
import { UsersService } from './users.service';

const EventHandlers = [UserRegisteredHandler];

@Module({
  imports: [CqrsModule],
  providers: [
    UsersService,
    { provide: USERS_REPOSITORY, useClass: PrismaUsersRepository },
    ...EventHandlers,
  ],
  exports: [UsersService],
})
export class UsersModule {}
