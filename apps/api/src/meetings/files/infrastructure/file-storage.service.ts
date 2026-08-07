import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, rename, unlink } from 'fs/promises';
import { extname, join, resolve } from 'path';

@Injectable()
export class FileStorageService {
  private readonly logger = new Logger(FileStorageService.name);
  private readonly uploadRoot: string;

  constructor(configService: ConfigService) {
    this.uploadRoot = resolve(configService.get<string>('UPLOAD_ROOT')!);
  }

  async moveToMeetingDir(
    meetingId: string,
    fileId: string,
    tmpFilePath: string,
    originalName: string,
  ): Promise<string> {
    const meetingDir = join('meetings', meetingId);
    const relativePath = join(meetingDir, `${fileId}${extname(originalName)}`);
    await mkdir(join(this.uploadRoot, meetingDir), { recursive: true });
    await rename(tmpFilePath, join(this.uploadRoot, relativePath));
    return relativePath;
  }

  async deleteTmpFile(tmpFilePath: string): Promise<void> {
    try {
      await unlink(tmpFilePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.warn(`Failed to delete temp file ${tmpFilePath}: ${(error as Error).message}`);
      }
    }
  }

  resolveAbsolutePath(storagePath: string): string {
    return join(this.uploadRoot, storagePath);
  }

  async deleteFile(storagePath: string): Promise<void> {
    try {
      await unlink(this.resolveAbsolutePath(storagePath));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.warn(`Failed to delete file ${storagePath}: ${(error as Error).message}`);
      }
    }
  }
}
