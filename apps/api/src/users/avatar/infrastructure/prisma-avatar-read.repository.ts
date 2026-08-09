import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { AvatarReadRepository } from '../domain/avatar-read.repository';
import { AvatarProjection } from '../read-model/avatar-projection';
import { toAvatarProjection } from './to-avatar-projection';

@Injectable()
export class PrismaAvatarReadRepository implements AvatarReadRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByUserId(userId: string): Promise<AvatarProjection | null> {
    const record = await this.prisma.avatar.findUnique({ where: { userId } });
    return record ? toAvatarProjection(record) : null;
  }
}
