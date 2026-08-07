import { Inject, NotFoundException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { MEETINGS_READ_REPOSITORY } from '../../../domain/meetings-read.repository';
import type { MeetingsReadRepository } from '../../../domain/meetings-read.repository';
import { MEETING_FILES_READ_REPOSITORY } from '../../domain/meeting-files-read.repository';
import type { MeetingFilesReadRepository } from '../../domain/meeting-files-read.repository';
import { FileStorageService } from '../../infrastructure/file-storage.service';
import { MeetingFileDownload } from '../../read-model/meeting-file-download';
import { GetMeetingFileQuery } from '../get-meeting-file.query';

@QueryHandler(GetMeetingFileQuery)
export class GetMeetingFileHandler implements IQueryHandler<
  GetMeetingFileQuery,
  MeetingFileDownload
> {
  constructor(
    @Inject(MEETINGS_READ_REPOSITORY)
    private readonly meetingsReadRepository: MeetingsReadRepository,
    @Inject(MEETING_FILES_READ_REPOSITORY)
    private readonly meetingFilesReadRepository: MeetingFilesReadRepository,
    private readonly fileStorageService: FileStorageService,
  ) {}

  async execute({ meetingId, fileId, ownerId }: GetMeetingFileQuery): Promise<MeetingFileDownload> {
    const meeting = await this.meetingsReadRepository.findOne(meetingId, ownerId);
    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    const file = await this.meetingFilesReadRepository.findOne(meetingId, fileId);
    if (!file) {
      throw new NotFoundException('File not found');
    }

    return {
      absolutePath: this.fileStorageService.resolveAbsolutePath(file.storagePath),
      originalName: file.originalName,
      mimeType: file.mimeType,
    };
  }
}
