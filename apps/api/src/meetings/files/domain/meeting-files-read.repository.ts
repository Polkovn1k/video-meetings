import { MeetingFileProjection } from '../read-model/meeting-file-projection';

export const MEETING_FILES_READ_REPOSITORY = Symbol('MEETING_FILES_READ_REPOSITORY');

export interface MeetingFilesReadRepository {
  findMany(meetingId: string): Promise<MeetingFileProjection[]>;
  findOne(meetingId: string, fileId: string): Promise<MeetingFileProjection | null>;
}
