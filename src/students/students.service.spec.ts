import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { DataSource, QueryFailedError } from 'typeorm';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { StudentsService } from './students.service.js';
import { Student } from './entities/student.entity.js';
import { User, UserRole } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy.js';

describe('StudentsService', () => {
  let service: StudentsService;
  let mockStudentRepo: {
    find: ReturnType<typeof vi.fn>;
    findOneBy: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let mockDataSource: { transaction: ReturnType<typeof vi.fn> };
  let mockUsersService: { toSafeUser: ReturnType<typeof vi.fn> };

  const studentUser: AuthenticatedUser = {
    id: 10,
    email: 'john@example.com',
    role: UserRole.STUDENT,
  };

  const adminUser: AuthenticatedUser = {
    id: 1,
    email: 'admin@example.com',
    role: UserRole.ADMIN,
  };

  beforeEach(async () => {
    mockStudentRepo = {
      find: vi.fn(),
      findOneBy: vi.fn(),
      delete: vi.fn(),
    };
    mockDataSource = {
      transaction: vi.fn(),
    };
    mockUsersService = {
      toSafeUser: vi.fn((user: User) => ({
        id: user.id,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentsService,
        { provide: getRepositoryToken(Student), useValue: mockStudentRepo },
        { provide: DataSource, useValue: mockDataSource },
        { provide: UsersService, useValue: mockUsersService },
      ],
    }).compile();

    service = module.get<StudentsService>(StudentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('hashes password, assigns student role, and creates user and student in a transaction', async () => {
    const now = new Date();
    const createdEntities: unknown[] = [];
    const manager = {
      create: vi.fn((_entity: unknown, data: Record<string, unknown>) => ({
        ...data,
      })),
      save: vi.fn((entity: unknown, data: Record<string, unknown>) => {
        createdEntities.push({ entity, data });
        if (entity === User) {
          return Promise.resolve({
            id: 10,
            ...data,
            createdAt: now,
            updatedAt: now,
          });
        }
        return Promise.resolve({
          id: 20,
          ...data,
          createdAt: now,
          updatedAt: now,
        });
      }),
    };
    mockDataSource.transaction.mockImplementation(
      (cb: (m: typeof manager) => Promise<unknown>) => cb(manager),
    );

    const result = await service.create({
      firstName: 'John',
      lastName: 'David',
      email: 'John@Example.com',
      password: 'John@12345',
      confirmPassword: 'John@12345',
    });

    expect(result.id).toBe(20);
    expect(result.userId).toBe(10);
    expect(result.email).toBe('john@example.com');
    expect(result.user.role).toBe(UserRole.STUDENT);
    expect('password' in result.user).toBe(false);

    const savedUserCall = createdEntities.find((c: any) => c.entity === User) as {
      data: { password: string; role: UserRole };
    };
    expect(savedUserCall.data.role).toBe(UserRole.STUDENT);
    expect(savedUserCall.data.password).not.toBe('John@12345');
    expect(await bcrypt.compare('John@12345', savedUserCall.data.password)).toBe(
      true,
    );
  });

  it('throws ConflictException on duplicate email ER_DUP_ENTRY', async () => {
    const dupError = new QueryFailedError('INSERT', [], {
      code: 'ER_DUP_ENTRY',
      errno: 1062,
    } as unknown as Error);
    mockDataSource.transaction.mockRejectedValue(dupError);

    await expect(
      service.create({
        firstName: 'John',
        lastName: 'David',
        email: 'john@example.com',
        password: 'John@12345',
        confirmPassword: 'John@12345',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('scopes findAll to current user for students and returns all for admins', async () => {
    mockStudentRepo.find.mockResolvedValue([]);

    await service.findAll(studentUser);
    expect(mockStudentRepo.find).toHaveBeenCalledWith({
      where: { userId: 10 },
    });

    await service.findAll(adminUser);
    expect(mockStudentRepo.find).toHaveBeenCalledWith();
  });

  it('allows reading own profile and rejects reading another student profile', async () => {
    mockStudentRepo.findOneBy.mockResolvedValue({ id: 20, userId: 10 });
    await expect(service.findOne(20, studentUser)).resolves.toEqual({
      id: 20,
      userId: 10,
    });

    mockStudentRepo.findOneBy.mockResolvedValue({ id: 21, userId: 99 });
    await expect(service.findOne(21, studentUser)).rejects.toThrow(
      ForbiddenException,
    );

    mockStudentRepo.findOneBy.mockResolvedValue(null);
    await expect(service.findOne(999, studentUser)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('prevents updating or deleting another student profile', async () => {
    mockStudentRepo.findOneBy.mockResolvedValue({ id: 21, userId: 99 });

    await expect(
      service.update(21, { firstName: 'Hack' }, studentUser),
    ).rejects.toThrow(ForbiddenException);
    await expect(service.remove(21, studentUser)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('deletes own student profile', async () => {
    mockStudentRepo.findOneBy.mockResolvedValue({ id: 20, userId: 10 });
    mockStudentRepo.delete.mockResolvedValue({ affected: 1 });

    await expect(service.remove(20, studentUser)).resolves.toBeUndefined();
    expect(mockStudentRepo.delete).toHaveBeenCalledWith({ id: 20 });
  });
});
