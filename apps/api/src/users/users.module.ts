import { forwardRef, Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { AuthModule } from '../auth/auth.module';
import { AvatarStorageService } from './avatar/infrastructure/avatar-storage.service';
import { UpdateProfileNameHandler } from './commands/handlers/update-profile-name.handler';
import { USERS_REPOSITORY } from './domain/users.repository';
import { UserRegisteredHandler } from './events/handlers/user-registered.handler';
import { PrismaUsersRepository } from './infrastructure/prisma-users.repository';
import { GetProfileHandler } from './queries/handlers/get-profile.handler';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

const CommandHandlers = [UpdateProfileNameHandler];
const QueryHandlers = [GetProfileHandler];
const EventHandlers = [UserRegisteredHandler];

@Module({
  imports: [CqrsModule, forwardRef(() => AuthModule)],
  controllers: [UsersController],
  providers: [
    UsersService,
    AvatarStorageService,
    { provide: USERS_REPOSITORY, useClass: PrismaUsersRepository },
    ...CommandHandlers,
    ...QueryHandlers,
    ...EventHandlers,
  ],
  exports: [UsersService],
})
export class UsersModule {}
