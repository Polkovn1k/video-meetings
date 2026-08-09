import { AvatarProjection } from '../read-model/avatar-projection';

export const AVATAR_READ_REPOSITORY = Symbol('AVATAR_READ_REPOSITORY');

export interface AvatarReadRepository {
  findByUserId(userId: string): Promise<AvatarProjection | null>;
}
