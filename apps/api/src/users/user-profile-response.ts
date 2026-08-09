import { User } from './domain/user.entity';
import { UserProfile } from './read-model/user-profile';

export function toUserProfile(user: User, hasAvatar: boolean): UserProfile {
  return {
    email: user.email,
    name: user.name,
    avatarUrl: hasAvatar ? '/users/me/avatar' : null,
  };
}
