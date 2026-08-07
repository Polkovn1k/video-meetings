import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  MeetingFileInput,
  MeetingFilesWriteRepository,
} from '../domain/meeting-files-write.repository';
import { MeetingFileProjection } from '../read-model/meeting-file-projection';

@Injectable()
export class PrismaMeetingFilesWriteRepository implements MeetingFilesWriteRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(file: MeetingFileInput): Promise<MeetingFileProjection> {
    const record = await this.prisma.meetingFile.create({
      data: {
        id: file.id,
        meetingId: file.meetingId,
        originalName: file.originalName,
        mimeType: file.mimeType,
        sizeBytes: file.sizeBytes,
        storagePath: file.storagePath,
      },
    });

    return {
      id: record.id,
      originalName: record.originalName,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      storagePath: record.storagePath,
      createdAt: record.createdAt,
    };
  }

  async remove(fileId: string): Promise<void> {
    await this.prisma.meetingFile.delete({ where: { id: fileId } });
  }
}
