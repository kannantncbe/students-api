import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { JwtStrategy } from './jwt.strategy.js';
import { UsersService } from '../../users/users.service.js';
import { UserRole } from '../../users/entities/user.entity.js';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  let mockUsersService: { findById: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    mockUsersService = {
      findById: vi.fn(),
    };
    const mockConfigService = {
      get: vi.fn((key: string) =>
        key === 'JWT_SECRET' ? 'test-secret' : undefined,
      ),
    } as unknown as ConfigService;

    strategy = new JwtStrategy(
      mockConfigService,
      mockUsersService as unknown as UsersService,
    );
  });

  it('returns AuthenticatedUser for active user', async () => {
    mockUsersService.findById.mockResolvedValue({
      id: 1,
      email: 'john@example.com',
      role: UserRole.STUDENT,
      isActive: true,
    });

    const user = await strategy.validate({
      sub: 1,
      email: 'john@example.com',
      role: UserRole.STUDENT,
    });

    expect(user).toEqual({
      id: 1,
      email: 'john@example.com',
      role: UserRole.STUDENT,
    });
  });

  it('throws UnauthorizedException when user is missing or inactive', async () => {
    mockUsersService.findById.mockResolvedValue(null);
    await expect(
      strategy.validate({
        sub: 99,
        email: 'missing@example.com',
        role: UserRole.STUDENT,
      }),
    ).rejects.toThrow(UnauthorizedException);

    mockUsersService.findById.mockResolvedValue({
      id: 2,
      email: 'inactive@example.com',
      role: UserRole.STUDENT,
      isActive: false,
    });
    await expect(
      strategy.validate({
        sub: 2,
        email: 'inactive@example.com',
        role: UserRole.STUDENT,
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
