import { MeetingFileProjection } from '../read-model/meeting-file-projection';

export const MEETING_FILES_WRITE_REPOSITORY = Symbol('MEETING_FILES_WRITE_REPOSITORY');

export interface MeetingFileInput {
  id: string;
  meetingId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
}

export interface MeetingFilesWriteRepository {
  save(file: MeetingFileInput): Promise<MeetingFileProjection>;
  remove(fileId: string): Promise<void>;
}
