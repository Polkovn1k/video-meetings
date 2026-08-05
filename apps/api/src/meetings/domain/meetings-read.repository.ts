import { MeetingProjection } from '../read-model/meeting-projection';

export const MEETINGS_READ_REPOSITORY = Symbol('MEETINGS_READ_REPOSITORY');

export interface MeetingsReadRepository {
  findMany(ownerId: string, limit?: number): Promise<MeetingProjection[]>;
  findOne(id: string, ownerId: string): Promise<MeetingProjection | null>;
}
