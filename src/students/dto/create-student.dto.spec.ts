import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, it, expect } from 'vitest';
import { CreateStudentDto } from './create-student.dto.js';

describe('CreateStudentDto', () => {
  const validPayload = {
    firstName: 'John',
    lastName: 'David',
    email: 'john@example.com',
    password: 'John@12345',
    confirmPassword: 'John@12345',
  };

  it('passes with valid registration payload', async () => {
    const dto = plainToInstance(CreateStudentDto, validPayload);
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('fails when password is weak', async () => {
    const dto = plainToInstance(CreateStudentDto, {
      ...validPayload,
      password: 'weak',
      confirmPassword: 'weak',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'password')).toBe(true);
  });

  it('fails when confirmPassword does not match password', async () => {
    const dto = plainToInstance(CreateStudentDto, {
      ...validPayload,
      confirmPassword: 'Other@12345',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'confirmPassword')).toBe(true);
  });

  it('fails when email is invalid', async () => {
    const dto = plainToInstance(CreateStudentDto, {
      ...validPayload,
      email: 'not-an-email',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'email')).toBe(true);
  });
});
