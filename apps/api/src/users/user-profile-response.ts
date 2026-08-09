import { User } from './domain/user.entity';
import { UserProfile } from './read-model/user-profile';

export function toUserProfile(user: User): UserProfile {
  return {
    email: user.email,
    name: user.name,
    // Аватар появится в фазе 2, до тех пор ссылки на него нет.
    avatarUrl: null,
  };
}
