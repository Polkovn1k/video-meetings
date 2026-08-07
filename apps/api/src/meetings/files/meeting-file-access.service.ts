import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { MEETINGS_READ_REPOSITORY } from '../domain/meetings-read.repository';
import type { MeetingsReadRepository } from '../domain/meetings-read.repository';
import { MEETING_FILES_READ_REPOSITORY } from './domain/meeting-files-read.repository';
import type { MeetingFilesReadRepository } from './domain/meeting-files-read.repository';
import { MeetingFileProjection } from './read-model/meeting-file-projection';

@Injectable()
export class MeetingFileAccessService {
  constructor(
    @Inject(MEETINGS_READ_REPOSITORY)
    private readonly meetingsReadRepository: MeetingsReadRepository,
    @Inject(MEETING_FILES_READ_REPOSITORY)
    private readonly meetingFilesReadRepository: MeetingFilesReadRepository,
  ) {}

  async resolveOwnedFile(
    meetingId: string,
    fileId: string,
    ownerId: string,
  ): Promise<MeetingFileProjection> {
    const meeting = await this.meetingsReadRepository.findOne(meetingId, ownerId);
    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    const file = await this.meetingFilesReadRepository.findOne(meetingId, fileId);
    if (!file) {
      throw new NotFoundException('File not found');
    }

    return file;
  }
}
