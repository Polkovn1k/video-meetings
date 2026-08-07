import { Inject, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { MEETINGS_READ_REPOSITORY } from '../../../domain/meetings-read.repository';
import type { MeetingsReadRepository } from '../../../domain/meetings-read.repository';
import { MEETING_FILES_READ_REPOSITORY } from '../../domain/meeting-files-read.repository';
import type { MeetingFilesReadRepository } from '../../domain/meeting-files-read.repository';
import { MEETING_FILES_WRITE_REPOSITORY } from '../../domain/meeting-files-write.repository';
import type { MeetingFilesWriteRepository } from '../../domain/meeting-files-write.repository';
import { FileStorageService } from '../../infrastructure/file-storage.service';
import { DeleteMeetingFileCommand } from '../delete-meeting-file.command';

@CommandHandler(DeleteMeetingFileCommand)
export class DeleteMeetingFileHandler implements ICommandHandler<DeleteMeetingFileCommand, void> {
  constructor(
    @Inject(MEETINGS_READ_REPOSITORY)
    private readonly meetingsReadRepository: MeetingsReadRepository,
    @Inject(MEETING_FILES_READ_REPOSITORY)
    private readonly meetingFilesReadRepository: MeetingFilesReadRepository,
    @Inject(MEETING_FILES_WRITE_REPOSITORY)
    private readonly meetingFilesWriteRepository: MeetingFilesWriteRepository,
    private readonly fileStorageService: FileStorageService,
  ) {}

  async execute({ meetingId, fileId, ownerId }: DeleteMeetingFileCommand): Promise<void> {
    const meeting = await this.meetingsReadRepository.findOne(meetingId, ownerId);
    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    const file = await this.meetingFilesReadRepository.findOne(meetingId, fileId);
    if (!file) {
      throw new NotFoundException('File not found');
    }

    await this.meetingFilesWriteRepository.remove(fileId);
    await this.fileStorageService.deleteFile(file.storagePath);
  }
}
