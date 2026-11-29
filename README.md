# Students Management API

A NestJS 12 REST API for student registration, user authentication, and JWT-based ownership authorization backed by MySQL and TypeORM.

## Tech Stack

- **Runtime:** Node.js 24 (Native ESM, TypeScript `NodeNext`)
- **Framework:** NestJS 12
- **Database:** MySQL 8.4 + TypeORM (`synchronize: false`, schema managed via migrations)
- **Authentication:** `@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`, `bcryptjs`
- **Validation:** `class-validator`, `class-transformer` (global `ValidationPipe` with `whitelist`, `forbidNonWhitelisted`, `transform`)
- **Testing & Linting:** Vitest, `oxlint`
- **Observability:** `@nestjs/observe`

## Environment Variables

Configure `.env` in the project root (never commit real secrets):

```env
DB_HOST=localhost
DB_PORT=3308
DB_USERNAME=root
DB_PASSWORD=your_db_password
DB_NAME=students_db

JWT_SECRET=your_secure_random_secret
JWT_EXPIRES_IN=1h

# Populated by `npx @nestjs/observe link`
OBSERVE_APP_KEY=
OBSERVE_APP_SECRET=
```

## Project Setup

```bash
npm install
```

## Database & Migrations

TypeORM `synchronize` is disabled. Run migrations before starting the app:

```bash
# Show migration status
npm run migration:show

# Build and run pending migrations
npm run migration:run

# Revert the last applied migration
npm run migration:revert
```

### Schema Overview
- **`users`**: `id`, `email` (unique), `password` (bcrypt hash, `select: false`), `role` (default `'student'`), `isActive` (default `true`), `createdAt`, `updatedAt`.
- **`students`**: Existing profile fields plus `userId` (`INT NULL`, unique index `UQ_students_userId`, foreign key `FK_students_userId` -> `users.id` with `ON DELETE CASCADE`). `userId` is staged nullable to preserve legacy student records.

## Running the Application

```bash
# Development (watch mode)
npm run start:dev

# Standard start
npm run start

# Production build & run
npm run build
npm run start:prod
```

The server listens on `http://localhost:3000`.

## API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/students` | Public | Register a new student (`User` + `Student` created in a transaction, `role` forced to `student`) |
| `POST` | `/auth/login` | Public | Authenticate with `email` & `password`, returns `{ access_token, user }` |
| `GET` | `/students` | JWT (`Bearer`) | Returns the authenticated student's profile (or all students for `admin`) |
| `GET` | `/students/:id` | JWT (`Bearer`) | Retrieve own student profile (`403` if accessing another student) |
| `PATCH` | `/students/:id` | JWT (`Bearer`) | Update own student profile (`403` if updating another student) |
| `DELETE` | `/students/:id` | JWT (`Bearer`) | Delete own student profile (`403` if deleting another student) |

## Testing & Linting

```bash
# Unit tests
npm test

# Watch mode
npm run test:watch

# Coverage
npm run test:cov

# End-to-end tests
npm run test:e2e

# Linter
npm run lint
```

## Observability

This project is instrumented with [NestJS Observe](https://observe.nestjs.com). To link your app and write `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` into `.env`, run:

```bash
npx @nestjs/observe link
```
