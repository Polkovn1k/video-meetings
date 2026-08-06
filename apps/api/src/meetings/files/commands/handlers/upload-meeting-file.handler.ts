import { Inject, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { randomUUID } from 'crypto';
import { MEETINGS_READ_REPOSITORY } from '../../../domain/meetings-read.repository';
import type { MeetingsReadRepository } from '../../../domain/meetings-read.repository';
import { MEETING_FILES_WRITE_REPOSITORY } from '../../domain/meeting-files-write.repository';
import type { MeetingFilesWriteRepository } from '../../domain/meeting-files-write.repository';
import { FileStorageService } from '../../infrastructure/file-storage.service';
import { MeetingFileProjection } from '../../read-model/meeting-file-projection';
import { UploadMeetingFileCommand } from '../upload-meeting-file.command';

@CommandHandler(UploadMeetingFileCommand)
export class UploadMeetingFileHandler implements ICommandHandler<
  UploadMeetingFileCommand,
  MeetingFileProjection
> {
  constructor(
    @Inject(MEETINGS_READ_REPOSITORY)
    private readonly meetingsReadRepository: MeetingsReadRepository,
    @Inject(MEETING_FILES_WRITE_REPOSITORY)
    private readonly meetingFilesWriteRepository: MeetingFilesWriteRepository,
    private readonly fileStorageService: FileStorageService,
  ) {}

  async execute(command: UploadMeetingFileCommand): Promise<MeetingFileProjection> {
    const { meetingId, ownerId, tmpFilePath, originalName, mimeType, sizeBytes } = command;

    const meeting = await this.meetingsReadRepository.findOne(meetingId, ownerId);
    if (!meeting) {
      await this.fileStorageService.deleteTmpFile(tmpFilePath);
      throw new NotFoundException('Meeting not found');
    }

    const id = randomUUID();
    const storagePath = await this.fileStorageService.moveToMeetingDir(
      meetingId,
      id,
      tmpFilePath,
      originalName,
    );

    return this.meetingFilesWriteRepository.save({
      id,
      meetingId,
      originalName,
      mimeType,
      sizeBytes,
      storagePath,
    });
  }
}
