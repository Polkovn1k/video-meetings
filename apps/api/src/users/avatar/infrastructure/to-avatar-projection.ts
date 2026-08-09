import { Avatar as AvatarRecord } from '@prisma/client';
import { AvatarProjection } from '../read-model/avatar-projection';

export function toAvatarProjection(record: AvatarRecord): AvatarProjection {
  return {
    id: record.id,
    userId: record.userId,
    originalName: record.originalName,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    storagePath: record.storagePath,
  };
}
