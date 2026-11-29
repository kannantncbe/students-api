import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import bcrypt from 'bcryptjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AuthService } from './auth.service.js';
import { UsersService } from '../users/users.service.js';
import { UserRole } from '../users/entities/user.entity.js';

describe('AuthService', () => {
  let service: AuthService;
  let mockUsersService: { findByEmailWithPassword: ReturnType<typeof vi.fn> };
  let mockJwtService: { signAsync: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    mockUsersService = {
      findByEmailWithPassword: vi.fn(),
    };
    mockJwtService = {
      signAsync: vi.fn().mockResolvedValue('signed.jwt.token'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('returns access_token and safe user for valid credentials', async () => {
    const hash = await bcrypt.hash('John@12345', 10);
    mockUsersService.findByEmailWithPassword.mockResolvedValue({
      id: 1,
      email: 'john@example.com',
      password: hash,
      role: UserRole.STUDENT,
      isActive: true,
    });

    const result = await service.login({
      email: 'John@Example.com',
      password: 'John@12345',
    });

    expect(result).toEqual({
      access_token: 'signed.jwt.token',
      user: {
        id: 1,
        email: 'john@example.com',
        role: UserRole.STUDENT,
      },
    });
    expect(mockJwtService.signAsync).toHaveBeenCalledWith({
      sub: 1,
      email: 'john@example.com',
      role: UserRole.STUDENT,
    });
  });

  it('throws UnauthorizedException for unregistered email', async () => {
    mockUsersService.findByEmailWithPassword.mockResolvedValue(null);

    await expect(
      service.login({ email: 'missing@example.com', password: 'John@12345' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException for incorrect password', async () => {
    const hash = await bcrypt.hash('John@12345', 10);
    mockUsersService.findByEmailWithPassword.mockResolvedValue({
      id: 1,
      email: 'john@example.com',
      password: hash,
      role: UserRole.STUDENT,
      isActive: true,
    });

    await expect(
      service.login({ email: 'john@example.com', password: 'WrongPassword!' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException for inactive account', async () => {
    const hash = await bcrypt.hash('John@12345', 10);
    mockUsersService.findByEmailWithPassword.mockResolvedValue({
      id: 1,
      email: 'john@example.com',
      password: hash,
      role: UserRole.STUDENT,
      isActive: false,
    });

    await expect(
      service.login({ email: 'john@example.com', password: 'John@12345' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
