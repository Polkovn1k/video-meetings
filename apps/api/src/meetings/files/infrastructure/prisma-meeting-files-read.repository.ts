import { Injectable } from '@nestjs/common';
import { MeetingFile as MeetingFileRecord } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { MeetingFilesReadRepository } from '../domain/meeting-files-read.repository';
import { MeetingFileProjection } from '../read-model/meeting-file-projection';

function toProjection(record: MeetingFileRecord): MeetingFileProjection {
  return {
    id: record.id,
    originalName: record.originalName,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    createdAt: record.createdAt,
  };
}

@Injectable()
export class PrismaMeetingFilesReadRepository implements MeetingFilesReadRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(meetingId: string): Promise<MeetingFileProjection[]> {
    const files = await this.prisma.meetingFile.findMany({
      where: { meetingId },
      orderBy: { createdAt: 'desc' },
    });
    return files.map(toProjection);
  }
}
