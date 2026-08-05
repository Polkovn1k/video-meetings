import { Inject, NotFoundException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { MEETINGS_READ_REPOSITORY } from '../../domain/meetings-read.repository';
import type { MeetingsReadRepository } from '../../domain/meetings-read.repository';
import { MeetingProjection } from '../../read-model/meeting-projection';
import { GetMeetingQuery } from '../get-meeting.query';

@QueryHandler(GetMeetingQuery)
export class GetMeetingHandler implements IQueryHandler<GetMeetingQuery, MeetingProjection> {
  constructor(
    @Inject(MEETINGS_READ_REPOSITORY)
    private readonly meetingsReadRepository: MeetingsReadRepository,
  ) {}

  async execute({ id, ownerId }: GetMeetingQuery): Promise<MeetingProjection> {
    const meeting = await this.meetingsReadRepository.findOne(id, ownerId);
    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    return meeting;
  }
}
