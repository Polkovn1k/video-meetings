import { BadRequestException, Inject } from '@nestjs/common';
import { CommandHandler, EventPublisher, ICommandHandler } from '@nestjs/cqrs';
import { randomUUID } from 'crypto';
import { Meeting } from '../../domain/meeting.entity';
import { InvalidMeetingError } from '../../domain/invalid-meeting.error';
import { MEETINGS_WRITE_REPOSITORY } from '../../domain/meetings-write.repository';
import type { MeetingsWriteRepository } from '../../domain/meetings-write.repository';
import { CreateMeetingCommand } from '../create-meeting.command';

@CommandHandler(CreateMeetingCommand)
export class CreateMeetingHandler implements ICommandHandler<CreateMeetingCommand, Meeting> {
  constructor(
    @Inject(MEETINGS_WRITE_REPOSITORY)
    private readonly meetingsRepository: MeetingsWriteRepository,
    private readonly eventPublisher: EventPublisher,
  ) {}

  async execute({ title, date, participants, ownerId }: CreateMeetingCommand): Promise<Meeting> {
    let meeting: Meeting;
    try {
      meeting = Meeting.schedule({ id: randomUUID(), title, date, participants, ownerId });
    } catch (error) {
      if (error instanceof InvalidMeetingError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    const publishedMeeting = this.eventPublisher.mergeObjectContext(meeting);
    await this.meetingsRepository.save(publishedMeeting);
    publishedMeeting.commit();

    return publishedMeeting;
  }
}
