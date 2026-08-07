export class MeetingFileNotFoundError extends Error {
  constructor(message = 'Meeting file not found') {
    super(message);
    this.name = 'MeetingFileNotFoundError';
  }
}
