import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { FileStorageService } from '../../infrastructure/file-storage.service';
import { MeetingFileAccessService } from '../../meeting-file-access.service';
import { MeetingFileDownload } from '../../read-model/meeting-file-download';
import { GetMeetingFileQuery } from '../get-meeting-file.query';

@QueryHandler(GetMeetingFileQuery)
export class GetMeetingFileHandler implements IQueryHandler<
  GetMeetingFileQuery,
  MeetingFileDownload
> {
  constructor(
    private readonly meetingFileAccessService: MeetingFileAccessService,
    private readonly fileStorageService: FileStorageService,
  ) {}

  async execute({ meetingId, fileId, ownerId }: GetMeetingFileQuery): Promise<MeetingFileDownload> {
    const file = await this.meetingFileAccessService.resolveOwnedFile(meetingId, fileId, ownerId);

    return {
      absolutePath: this.fileStorageService.resolveAbsolutePath(file.storagePath),
      originalName: file.originalName,
      mimeType: file.mimeType,
    };
  }
}
