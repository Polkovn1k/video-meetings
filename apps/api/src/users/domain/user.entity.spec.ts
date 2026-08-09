import { InvalidUserNameError } from './invalid-user-name.error';
import { User } from './user.entity';

describe('User', () => {
  const persistenceProps = {
    id: 'user-1',
    email: 'user@example.com',
    passwordHash: 'hashed',
    name: 'Ада Лавлейс',
  };

  describe('register', () => {
    it('creates a user without a name', async () => {
      const user = await User.register('user-1', 'user@example.com', 'secret123');

      expect(user.name).toBeNull();
      expect(user.toPersistence().name).toBeNull();
    });
  });

  describe('fromPersistence / toPersistence', () => {
    it('round-trips the name', () => {
      const user = User.fromPersistence(persistenceProps);

      expect(user.name).toBe('Ада Лавлейс');
      expect(user.toPersistence()).toEqual(persistenceProps);
    });

    it('keeps a missing name as null', () => {
      const user = User.fromPersistence({ ...persistenceProps, name: null });

      expect(user.name).toBeNull();
      expect(user.toPersistence().name).toBeNull();
    });
  });

  describe('updateName', () => {
    it('replaces the current name', () => {
      const user = User.fromPersistence({ ...persistenceProps, name: null });

      user.updateName('Грейс Хоппер');

      expect(user.name).toBe('Грейс Хоппер');
      expect(user.toPersistence().name).toBe('Грейс Хоппер');
    });

    it('trims surrounding whitespace', () => {
      const user = User.fromPersistence(persistenceProps);

      user.updateName('  Грейс Хоппер  ');

      expect(user.name).toBe('Грейс Хоппер');
    });

    it.each(['', '   '])('rejects a blank name (%p)', (blank) => {
      const user = User.fromPersistence(persistenceProps);

      expect(() => user.updateName(blank)).toThrow(InvalidUserNameError);
      expect(user.name).toBe('Ада Лавлейс');
    });
  });
});
