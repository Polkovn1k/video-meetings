import { Injectable } from '@nestjs/common';
import { Meeting as MeetingRecord } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { MeetingsReadRepository } from '../domain/meetings-read.repository';
import { MeetingProjection } from '../read-model/meeting-projection';

function toProjection(record: MeetingRecord): MeetingProjection {
  return {
    id: record.id,
    title: record.title,
    date: record.date,
    participants: record.participants,
  };
}

@Injectable()
export class PrismaMeetingsReadRepository implements MeetingsReadRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(ownerId: string, limit?: number): Promise<MeetingProjection[]> {
    const meetings = await this.prisma.meeting.findMany({
      where: { ownerId },
      orderBy: { date: 'desc' },
      take: limit,
    });
    return meetings.map(toProjection);
  }

  async findOne(id: string, ownerId: string): Promise<MeetingProjection | null> {
    const meeting = await this.prisma.meeting.findFirst({ where: { id, ownerId } });
    return meeting ? toProjection(meeting) : null;
  }
}
