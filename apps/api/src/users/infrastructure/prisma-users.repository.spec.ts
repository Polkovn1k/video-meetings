import { PrismaService } from '../../prisma/prisma.service';
import { PrismaUsersRepository } from './prisma-users.repository';

describe('PrismaUsersRepository', () => {
  let findUnique: jest.Mock;
  let update: jest.Mock;
  let repository: PrismaUsersRepository;

  beforeEach(() => {
    findUnique = jest.fn();
    update = jest.fn();
    const prisma = { user: { findUnique, update } } as unknown as PrismaService;
    repository = new PrismaUsersRepository(prisma);
  });

  describe('findById', () => {
    it('reconstructs the user entity from the record', async () => {
      findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'user@example.com',
        passwordHash: 'hashed',
        name: 'Ада Лавлейс',
      });

      const user = await repository.findById('user-1');

      expect(findUnique).toHaveBeenCalledWith({ where: { id: 'user-1' } });
      expect(user?.name).toBe('Ада Лавлейс');
    });

    it('returns null when there is no such user', async () => {
      findUnique.mockResolvedValue(null);

      await expect(repository.findById('user-1')).resolves.toBeNull();
    });
  });

  describe('updateName', () => {
    it('updates only the name column', async () => {
      await repository.updateName('user-1', 'Грейс Хоппер');

      expect(update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { name: 'Грейс Хоппер' },
      });
    });
  });
});
