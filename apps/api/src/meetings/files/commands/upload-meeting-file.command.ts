export class UploadMeetingFileCommand {
  constructor(
    public readonly meetingId: string,
    public readonly ownerId: string,
    public readonly tmpFilePath: string,
    public readonly originalName: string,
    public readonly mimeType: string,
    public readonly sizeBytes: number,
  ) {}
}
