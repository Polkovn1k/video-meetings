import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModuleOptions } from '@nestjs/platform-express';
import { mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import { extname, join, resolve } from 'path';
import { randomUUID } from 'crypto';
import { isAllowedFile } from './allowed-file-types';

export function createMulterOptions(configService: ConfigService): MulterModuleOptions {
  const tmpDir = join(resolve(configService.get<string>('UPLOAD_ROOT')!), 'tmp');
  mkdirSync(tmpDir, { recursive: true });

  return {
    storage: diskStorage({
      destination: tmpDir,
      filename: (_req, file, cb) => cb(null, `${randomUUID()}${extname(file.originalname)}`),
    }),
    limits: { fileSize: configService.get<number>('MAX_FILE_SIZE_BYTES') },
    fileFilter: (_req, file, cb) => {
      if (!isAllowedFile(file.originalname, file.mimetype)) {
        cb(new BadRequestException('Unsupported file type'), false);
        return;
      }
      cb(null, true);
    },
  };
}
