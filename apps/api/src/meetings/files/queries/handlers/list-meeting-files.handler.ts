import { Inject, NotFoundException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { MEETINGS_READ_REPOSITORY } from '../../../domain/meetings-read.repository';
import type { MeetingsReadRepository } from '../../../domain/meetings-read.repository';
import { MEETING_FILES_READ_REPOSITORY } from '../../domain/meeting-files-read.repository';
import type { MeetingFilesReadRepository } from '../../domain/meeting-files-read.repository';
import { MeetingFileProjection } from '../../read-model/meeting-file-projection';
import { ListMeetingFilesQuery } from '../list-meeting-files.query';

@QueryHandler(ListMeetingFilesQuery)
export class ListMeetingFilesHandler implements IQueryHandler<
  ListMeetingFilesQuery,
  MeetingFileProjection[]
> {
  constructor(
    @Inject(MEETINGS_READ_REPOSITORY)
    private readonly meetingsReadRepository: MeetingsReadRepository,
    @Inject(MEETING_FILES_READ_REPOSITORY)
    private readonly meetingFilesReadRepository: MeetingFilesReadRepository,
  ) {}

  async execute({ meetingId, ownerId }: ListMeetingFilesQuery): Promise<MeetingFileProjection[]> {
    const meeting = await this.meetingsReadRepository.findOne(meetingId, ownerId);
    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    return this.meetingFilesReadRepository.findMany(meetingId);
  }
}
