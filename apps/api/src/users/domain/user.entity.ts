import { AggregateRoot } from '@nestjs/cqrs';
import * as bcrypt from 'bcrypt';
import { UserRegisteredEvent } from './events/user-registered.event';
import { InvalidUserNameError } from './invalid-user-name.error';

const PASSWORD_SALT_ROUNDS = 10;

interface UserPersistenceProps {
  id: string;
  email: string;
  passwordHash: string;
  name: string | null;
}

export class User extends AggregateRoot {
  private constructor(
    public readonly id: string,
    public readonly email: string,
    private readonly passwordHash: string,
    private currentName: string | null,
  ) {
    super();
  }

  get name(): string | null {
    return this.currentName;
  }

  static async register(id: string, email: string, password: string): Promise<User> {
    const passwordHash = await bcrypt.hash(password, PASSWORD_SALT_ROUNDS);
    const user = new User(id, email, passwordHash, null);
    user.apply(new UserRegisteredEvent(user.id, user.email));
    return user;
  }

  static fromPersistence(props: UserPersistenceProps): User {
    return new User(props.id, props.email, props.passwordHash, props.name);
  }

  updateName(name: string): void {
    const trimmedName = name.trim();
    if (!trimmedName) {
      throw new InvalidUserNameError('Name must not be empty');
    }
    this.currentName = trimmedName;
  }

  verifyPassword(password: string): Promise<boolean> {
    return bcrypt.compare(password, this.passwordHash);
  }

  toPersistence(): UserPersistenceProps {
    return {
      id: this.id,
      email: this.email,
      passwordHash: this.passwordHash,
      name: this.currentName,
    };
  }
}
