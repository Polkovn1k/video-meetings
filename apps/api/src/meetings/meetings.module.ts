import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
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

const CommandHandlers = [CreateMeetingHandler];
const QueryHandlers = [ListMeetingsHandler, GetMeetingHandler];
const EventHandlers = [MeetingCreatedHandler];

@Module({
  imports: [CqrsModule, AuthModule],
  controllers: [MeetingsController],
  providers: [
    ...CommandHandlers,
    ...QueryHandlers,
    ...EventHandlers,
    { provide: MEETINGS_WRITE_REPOSITORY, useClass: PrismaMeetingsWriteRepository },
    { provide: MEETINGS_READ_REPOSITORY, useClass: PrismaMeetingsReadRepository },
  ],
})
export class MeetingsModule {}
