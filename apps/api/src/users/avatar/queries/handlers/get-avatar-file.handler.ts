import { Inject, NotFoundException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { AVATAR_READ_REPOSITORY } from '../../domain/avatar-read.repository';
import type { AvatarReadRepository } from '../../domain/avatar-read.repository';
import { AvatarStorageService } from '../../infrastructure/avatar-storage.service';
import { AvatarDownload } from '../../read-model/avatar-download';
import { GetAvatarFileQuery } from '../get-avatar-file.query';

@QueryHandler(GetAvatarFileQuery)
export class GetAvatarFileHandler implements IQueryHandler<GetAvatarFileQuery, AvatarDownload> {
  constructor(
    @Inject(AVATAR_READ_REPOSITORY)
    private readonly avatarReadRepository: AvatarReadRepository,
    private readonly avatarStorageService: AvatarStorageService,
  ) {}

  async execute({ userId }: GetAvatarFileQuery): Promise<AvatarDownload> {
    const avatar = await this.avatarReadRepository.findByUserId(userId);
    if (!avatar) {
      throw new NotFoundException('Avatar not found');
    }

    return {
      absolutePath: this.avatarStorageService.resolveAbsolutePath(avatar.storagePath),
      originalName: avatar.originalName,
      mimeType: avatar.mimeType,
    };
  }
}
