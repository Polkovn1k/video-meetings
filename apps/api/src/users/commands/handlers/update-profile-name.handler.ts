import { BadRequestException, Inject, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { AVATAR_READ_REPOSITORY } from '../../avatar/domain/avatar-read.repository';
import type { AvatarReadRepository } from '../../avatar/domain/avatar-read.repository';
import { InvalidUserNameError } from '../../domain/invalid-user-name.error';
import { USERS_REPOSITORY } from '../../domain/users.repository';
import type { UsersRepository } from '../../domain/users.repository';
import { UserProfile } from '../../read-model/user-profile';
import { toUserProfile } from '../../user-profile-response';
import { UpdateProfileNameCommand } from '../update-profile-name.command';

@CommandHandler(UpdateProfileNameCommand)
export class UpdateProfileNameHandler implements ICommandHandler<
  UpdateProfileNameCommand,
  UserProfile
> {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly usersRepository: UsersRepository,
    @Inject(AVATAR_READ_REPOSITORY)
    private readonly avatarReadRepository: AvatarReadRepository,
  ) {}

  async execute({ userId, name }: UpdateProfileNameCommand): Promise<UserProfile> {
    const user = await this.usersRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    try {
      user.updateName(name);
    } catch (error) {
      if (error instanceof InvalidUserNameError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    await this.usersRepository.updateName(user.id, user.name);
    const avatar = await this.avatarReadRepository.findByUserId(userId);
    return toUserProfile(user, avatar !== null);
  }
}
