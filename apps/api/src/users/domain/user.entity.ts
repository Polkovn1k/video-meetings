import { AggregateRoot } from '@nestjs/cqrs';
import * as bcrypt from 'bcrypt';
import { UserRegisteredEvent } from './events/user-registered.event';

const PASSWORD_SALT_ROUNDS = 10;

interface UserPersistenceProps {
  id: string;
  email: string;
  passwordHash: string;
}

export class User extends AggregateRoot {
  private constructor(
    public readonly id: string,
    public readonly email: string,
    private readonly passwordHash: string,
  ) {
    super();
  }

  static async register(id: string, email: string, password: string): Promise<User> {
    const passwordHash = await bcrypt.hash(password, PASSWORD_SALT_ROUNDS);
    const user = new User(id, email, passwordHash);
    user.apply(new UserRegisteredEvent(user.id, user.email));
    return user;
  }

  static fromPersistence(props: UserPersistenceProps): User {
    return new User(props.id, props.email, props.passwordHash);
  }

  verifyPassword(password: string): Promise<boolean> {
    return bcrypt.compare(password, this.passwordHash);
  }

  toPersistence(): UserPersistenceProps {
    return { id: this.id, email: this.email, passwordHash: this.passwordHash };
  }
}
