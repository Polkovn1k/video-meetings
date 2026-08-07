import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { AuthModule } from '../auth/auth.module';
import { MeetingsController } from './meetings.controller';
import { CreateMeetingHandler } from './commands/handlers/create-meeting.handler';
import { MEETINGS_READ_REPOSITORY } from './domain/meetings-read.repository';
import { MEETINGS_WRITE_REPOSITORY } from './domain/meetings-write.repository';
import { MeetingCreatedHandler } from './events/handlers/meeting-created.handler';
import { PrismaMeetingsReadRepository } from './infrastructure/prisma-meetings-read.repository';
import { PrismaMeetingsWriteRepository } from './infrastructure/prisma-meetings-write.repository';
import { GetMeetingHandler } from './queries/handlers/get-meeting.handler';
import { ListMeetingsHandler } from './queries/handlers/list-meetings.handler';
import { MEETING_FILES_READ_REPOSITORY } from './files/domain/meeting-files-read.repository';
import { MEETING_FILES_WRITE_REPOSITORY } from './files/domain/meeting-files-write.repository';
import { PrismaMeetingFilesReadRepository } from './files/infrastructure/prisma-meeting-files-read.repository';
import { PrismaMeetingFilesWriteRepository } from './files/infrastructure/prisma-meeting-files-write.repository';
import { FileStorageService } from './files/infrastructure/file-storage.service';
import { MeetingFileAccessService } from './files/meeting-file-access.service';
import { createMulterOptions } from './files/infrastructure/multer-options.factory';
import { UploadMeetingFileHandler } from './files/commands/handlers/upload-meeting-file.handler';
import { DeleteMeetingFileHandler } from './files/commands/handlers/delete-meeting-file.handler';
import { ListMeetingFilesHandler } from './files/queries/handlers/list-meeting-files.handler';
import { GetMeetingFileHandler } from './files/queries/handlers/get-meeting-file.handler';
import { PayloadTooLargeExceptionFilter } from './files/infrastructure/payload-too-large.filter';

const CommandHandlers = [CreateMeetingHandler, UploadMeetingFileHandler, DeleteMeetingFileHandler];
const QueryHandlers = [
  ListMeetingsHandler,
  GetMeetingHandler,
  ListMeetingFilesHandler,
  GetMeetingFileHandler,
];
const EventHandlers = [MeetingCreatedHandler];

@Module({
  imports: [
    CqrsModule,
    AuthModule,
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: createMulterOptions,
    }),
  ],
  controllers: [MeetingsController],
  providers: [
    ...CommandHandlers,
    ...QueryHandlers,
    ...EventHandlers,
    FileStorageService,
    MeetingFileAccessService,
    PayloadTooLargeExceptionFilter,
    { provide: MEETINGS_WRITE_REPOSITORY, useClass: PrismaMeetingsWriteRepository },
    { provide: MEETINGS_READ_REPOSITORY, useClass: PrismaMeetingsReadRepository },
    { provide: MEETING_FILES_WRITE_REPOSITORY, useClass: PrismaMeetingFilesWriteRepository },
    { provide: MEETING_FILES_READ_REPOSITORY, useClass: PrismaMeetingFilesReadRepository },
  ],
})
export class MeetingsModule {}
