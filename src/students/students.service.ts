import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { Student } from './entities/student.entity.js';
import { CreateStudentDto } from './dto/create-student.dto.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';
import { User, UserRole } from '../users/entities/user.entity.js';
import { SafeUser, UsersService } from '../users/users.service.js';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy.js';

export type RegisteredStudentResponse = Omit<Student, 'user'> & {
  user: SafeUser;
};

function isDuplicateEntryError(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError = error.driverError as
    | { code?: string; errno?: number }
    | undefined;
  return driverError?.code === 'ER_DUP_ENTRY' || driverError?.errno === 1062;
}

@Injectable()
export class StudentsService {
  constructor(
    @InjectRepository(Student)
    private readonly studentsRepository: Repository<Student>,
    private readonly dataSource: DataSource,
    private readonly usersService: UsersService,
  ) {}

  private assertOwnershipOrAdmin(
    student: Student,
    currentUser: AuthenticatedUser,
  ): void {
    if (currentUser.role === UserRole.ADMIN) {
      return;
    }
    if (student.userId !== currentUser.id) {
      throw new ForbiddenException(
        'You do not have permission to access this student profile',
      );
    }
  }

  async create(
    createStudentDto: CreateStudentDto,
  ): Promise<RegisteredStudentResponse> {
    const email = createStudentDto.email.trim().toLowerCase();
    const hashedPassword = await bcrypt.hash(createStudentDto.password, 10);

    try {
      return await this.dataSource.transaction(async (manager) => {
        const user = manager.create(User, {
          email,
          password: hashedPassword,
          role: UserRole.STUDENT,
          isActive: createStudentDto.isActive ?? true,
        });
        const savedUser = await manager.save(User, user);

        const student = manager.create(Student, {
          firstName: createStudentDto.firstName,
          lastName: createStudentDto.lastName,
          email,
          phone: createStudentDto.phone,
          dateOfBirth: createStudentDto.dateOfBirth,
          isActive: createStudentDto.isActive ?? true,
          userId: savedUser.id,
        });
        const savedStudent = await manager.save(Student, student);

        return Object.assign(savedStudent, {
          user: this.usersService.toSafeUser(savedUser),
        }) as unknown as RegisteredStudentResponse;
      });
    } catch (error) {
      if (isDuplicateEntryError(error)) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }
  }

  async findAll(currentUser: AuthenticatedUser): Promise<Student[]> {
    if (currentUser.role === UserRole.ADMIN) {
      return this.studentsRepository.find();
    }
    return this.studentsRepository.find({
      where: { userId: currentUser.id },
    });
  }

  async findOne(id: number, currentUser: AuthenticatedUser): Promise<Student> {
    const student = await this.studentsRepository.findOneBy({ id });
    if (!student) {
      throw new NotFoundException(`Student with ID ${id} not found`);
    }
    this.assertOwnershipOrAdmin(student, currentUser);
    return student;
  }

  async update(
    id: number,
    updateStudentDto: UpdateStudentDto,
    currentUser: AuthenticatedUser,
  ): Promise<Student> {
    const student = await this.findOne(id, currentUser);
    const updates: Partial<Student> = Object.assign({}, updateStudentDto);
    if (updates.email) {
      updates.email = updates.email.trim().toLowerCase();
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        await manager.update(Student, { id: student.id }, updates);
        if (updates.email && student.userId !== null) {
          await manager.update(
            User,
            { id: student.userId },
            { email: updates.email },
          );
        }
        const updated = await manager.findOneBy(Student, { id: student.id });
        if (!updated) {
          throw new NotFoundException(`Student with ID ${id} not found`);
        }
        return updated;
      });
    } catch (error) {
      if (isDuplicateEntryError(error)) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }
  }

  async remove(id: number, currentUser: AuthenticatedUser): Promise<void> {
    const student = await this.findOne(id, currentUser);
    const result = await this.studentsRepository.delete({ id: student.id });
    if (result.affected === 0) {
      throw new NotFoundException(`Student with ID ${id} not found`);
    }
  }
}
