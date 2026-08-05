import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Meeting } from '../domain/meeting.entity';
import { MeetingsWriteRepository } from '../domain/meetings-write.repository';

@Injectable()
export class PrismaMeetingsWriteRepository implements MeetingsWriteRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(meeting: Meeting): Promise<void> {
    await this.prisma.meeting.create({
      data: {
        id: meeting.id,
        title: meeting.title,
        date: meeting.date,
        participants: meeting.participants,
        ownerId: meeting.ownerId,
      },
    });
  }
}
