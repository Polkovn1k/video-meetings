import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { AvatarInput, AvatarWriteRepository } from '../domain/avatar-write.repository';
import { AvatarProjection } from '../read-model/avatar-projection';
import { toAvatarProjection } from './to-avatar-projection';

@Injectable()
export class PrismaAvatarWriteRepository implements AvatarWriteRepository {
  constructor(private readonly prisma: PrismaService) {}

  async upsert(avatar: AvatarInput): Promise<AvatarProjection> {
    const record = await this.prisma.avatar.upsert({
      where: { userId: avatar.userId },
      update: {
        id: avatar.id,
        originalName: avatar.originalName,
        mimeType: avatar.mimeType,
        sizeBytes: avatar.sizeBytes,
        storagePath: avatar.storagePath,
      },
      create: {
        id: avatar.id,
        userId: avatar.userId,
        originalName: avatar.originalName,
        mimeType: avatar.mimeType,
        sizeBytes: avatar.sizeBytes,
        storagePath: avatar.storagePath,
      },
    });

    return toAvatarProjection(record);
  }
}
