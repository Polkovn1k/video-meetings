import { forwardRef, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { MulterModule } from '@nestjs/platform-express';
import { AuthModule } from '../auth/auth.module';
import { UploadAvatarHandler } from './avatar/commands/handlers/upload-avatar.handler';
import { AVATAR_READ_REPOSITORY } from './avatar/domain/avatar-read.repository';
import { AVATAR_WRITE_REPOSITORY } from './avatar/domain/avatar-write.repository';
import { AvatarStorageService } from './avatar/infrastructure/avatar-storage.service';
import { createAvatarMulterOptions } from './avatar/infrastructure/avatar-multer-options.factory';
import { PrismaAvatarReadRepository } from './avatar/infrastructure/prisma-avatar-read.repository';
import { PrismaAvatarWriteRepository } from './avatar/infrastructure/prisma-avatar-write.repository';
import { GetAvatarFileHandler } from './avatar/queries/handlers/get-avatar-file.handler';
import { UpdateProfileNameHandler } from './commands/handlers/update-profile-name.handler';
import { USERS_REPOSITORY } from './domain/users.repository';
import { UserRegisteredHandler } from './events/handlers/user-registered.handler';
import { PrismaUsersRepository } from './infrastructure/prisma-users.repository';
import { GetProfileHandler } from './queries/handlers/get-profile.handler';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

const CommandHandlers = [UpdateProfileNameHandler, UploadAvatarHandler];
const QueryHandlers = [GetProfileHandler, GetAvatarFileHandler];
const EventHandlers = [UserRegisteredHandler];

@Module({
  imports: [
    CqrsModule,
    forwardRef(() => AuthModule),
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: createAvatarMulterOptions,
    }),
  ],
  controllers: [UsersController],
  providers: [
    UsersService,
    AvatarStorageService,
    { provide: USERS_REPOSITORY, useClass: PrismaUsersRepository },
    { provide: AVATAR_READ_REPOSITORY, useClass: PrismaAvatarReadRepository },
    { provide: AVATAR_WRITE_REPOSITORY, useClass: PrismaAvatarWriteRepository },
    ...CommandHandlers,
    ...QueryHandlers,
    ...EventHandlers,
  ],
  exports: [UsersService],
})
export class UsersModule {}
