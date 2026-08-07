import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { MeetingFileNotFoundError } from '../../domain/meeting-file-not-found.error';
import { MEETING_FILES_WRITE_REPOSITORY } from '../../domain/meeting-files-write.repository';
import type { MeetingFilesWriteRepository } from '../../domain/meeting-files-write.repository';
import { FileStorageService } from '../../infrastructure/file-storage.service';
import { MeetingFileAccessService } from '../../meeting-file-access.service';
import { DeleteMeetingFileCommand } from '../delete-meeting-file.command';

@CommandHandler(DeleteMeetingFileCommand)
export class DeleteMeetingFileHandler implements ICommandHandler<DeleteMeetingFileCommand, void> {
  constructor(
    private readonly meetingFileAccessService: MeetingFileAccessService,
    @Inject(MEETING_FILES_WRITE_REPOSITORY)
    private readonly meetingFilesWriteRepository: MeetingFilesWriteRepository,
    private readonly fileStorageService: FileStorageService,
  ) {}

  async execute({ meetingId, fileId, ownerId }: DeleteMeetingFileCommand): Promise<void> {
    const file = await this.meetingFileAccessService.resolveOwnedFile(meetingId, fileId, ownerId);

    try {
      await this.meetingFilesWriteRepository.remove(fileId);
    } catch (error) {
      if (error instanceof MeetingFileNotFoundError) {
        // Already deleted by a concurrent request; deletion is idempotent.
        return;
      }
      throw error;
    }

    await this.fileStorageService.deleteFile(file.storagePath);
  }
}
