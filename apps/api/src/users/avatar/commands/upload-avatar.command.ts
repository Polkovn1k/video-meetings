export class UploadAvatarCommand {
  constructor(
    public readonly userId: string,
    public readonly tmpFilePath: string,
    public readonly originalName: string,
    public readonly mimeType: string,
    public readonly sizeBytes: number,
  ) {}
}
