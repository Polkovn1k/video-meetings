import { AvatarProjection } from '../read-model/avatar-projection';

export const AVATAR_WRITE_REPOSITORY = Symbol('AVATAR_WRITE_REPOSITORY');

export interface AvatarInput {
  id: string;
  userId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
}

export interface AvatarWriteRepository {
  upsert(avatar: AvatarInput): Promise<AvatarProjection>;
}
