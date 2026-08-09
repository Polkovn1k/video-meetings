import { Inject, NotFoundException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { AVATAR_READ_REPOSITORY } from '../../avatar/domain/avatar-read.repository';
import type { AvatarReadRepository } from '../../avatar/domain/avatar-read.repository';
import { USERS_REPOSITORY } from '../../domain/users.repository';
import type { UsersRepository } from '../../domain/users.repository';
import { UserProfile } from '../../read-model/user-profile';
import { toUserProfile } from '../../user-profile-response';
import { GetProfileQuery } from '../get-profile.query';

@QueryHandler(GetProfileQuery)
export class GetProfileHandler implements IQueryHandler<GetProfileQuery, UserProfile> {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly usersRepository: UsersRepository,
    @Inject(AVATAR_READ_REPOSITORY)
    private readonly avatarReadRepository: AvatarReadRepository,
  ) {}

  async execute({ userId }: GetProfileQuery): Promise<UserProfile> {
    const [user, avatar] = await Promise.all([
      this.usersRepository.findById(userId),
      this.avatarReadRepository.findByUserId(userId),
    ]);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return toUserProfile(user, avatar !== null);
  }
}
