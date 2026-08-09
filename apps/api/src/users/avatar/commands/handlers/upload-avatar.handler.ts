import { Inject, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { randomUUID } from 'crypto';
import { USERS_REPOSITORY } from '../../../domain/users.repository';
import type { UsersRepository } from '../../../domain/users.repository';
import { UserProfile } from '../../../read-model/user-profile';
import { toUserProfile } from '../../../user-profile-response';
import { AVATAR_READ_REPOSITORY } from '../../domain/avatar-read.repository';
import type { AvatarReadRepository } from '../../domain/avatar-read.repository';
import { AVATAR_WRITE_REPOSITORY } from '../../domain/avatar-write.repository';
import type { AvatarWriteRepository } from '../../domain/avatar-write.repository';
import { AvatarStorageService } from '../../infrastructure/avatar-storage.service';
import { UploadAvatarCommand } from '../upload-avatar.command';

@CommandHandler(UploadAvatarCommand)
export class UploadAvatarHandler implements ICommandHandler<UploadAvatarCommand, UserProfile> {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly usersRepository: UsersRepository,
    @Inject(AVATAR_READ_REPOSITORY)
    private readonly avatarReadRepository: AvatarReadRepository,
    @Inject(AVATAR_WRITE_REPOSITORY)
    private readonly avatarWriteRepository: AvatarWriteRepository,
    private readonly avatarStorageService: AvatarStorageService,
  ) {}

  async execute(command: UploadAvatarCommand): Promise<UserProfile> {
    const { userId, tmpFilePath, originalName, mimeType, sizeBytes } = command;

    const user = await this.usersRepository.findById(userId);
    if (!user) {
      await this.avatarStorageService.deleteTmpFile(tmpFilePath);
      throw new NotFoundException('User not found');
    }

    const existingAvatar = await this.avatarReadRepository.findByUserId(userId);
    const id = randomUUID();
    const storagePath = await this.avatarStorageService.replaceAvatarFile(
      userId,
      id,
      tmpFilePath,
      originalName,
    );

    await this.avatarWriteRepository.upsert({
      id,
      userId,
      originalName,
      mimeType,
      sizeBytes,
      storagePath,
    });

    if (existingAvatar && existingAvatar.storagePath !== storagePath) {
      await this.avatarStorageService.deleteFile(existingAvatar.storagePath);
    }

    return toUserProfile(user, true);
  }
}
