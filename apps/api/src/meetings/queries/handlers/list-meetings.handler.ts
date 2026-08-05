import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { MEETINGS_READ_REPOSITORY } from '../../domain/meetings-read.repository';
import type { MeetingsReadRepository } from '../../domain/meetings-read.repository';
import { MeetingProjection } from '../../read-model/meeting-projection';
import { ListMeetingsQuery } from '../list-meetings.query';

@QueryHandler(ListMeetingsQuery)
export class ListMeetingsHandler implements IQueryHandler<ListMeetingsQuery, MeetingProjection[]> {
  constructor(
    @Inject(MEETINGS_READ_REPOSITORY)
    private readonly meetingsReadRepository: MeetingsReadRepository,
  ) {}

  execute({ ownerId, limit }: ListMeetingsQuery): Promise<MeetingProjection[]> {
    return this.meetingsReadRepository.findMany(ownerId, limit);
  }
}
