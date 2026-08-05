import { Meeting } from './meeting.entity';

export const MEETINGS_WRITE_REPOSITORY = Symbol('MEETINGS_WRITE_REPOSITORY');

export interface MeetingsWriteRepository {
  save(meeting: Meeting): Promise<void>;
}
