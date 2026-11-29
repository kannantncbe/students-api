import {
  MigrationInterface,
  QueryRunner,
  TableColumn,
  TableForeignKey,
  TableIndex,
} from 'typeorm';

export class AddUserIdToStudents1732876900000 implements MigrationInterface {
  name = 'AddUserIdToStudents1732876900000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'students',
      new TableColumn({
        name: 'userId',
        type: 'int',
        isNullable: true,
      }),
    );

    await queryRunner.createIndex(
      'students',
      new TableIndex({
        name: 'UQ_students_userId',
        columnNames: ['userId'],
        isUnique: true,
      }),
    );

    await queryRunner.createForeignKey(
      'students',
      new TableForeignKey({
        name: 'FK_students_userId',
        columnNames: ['userId'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey('students', 'FK_students_userId');
    await queryRunner.dropIndex('students', 'UQ_students_userId');
    await queryRunner.dropColumn('students', 'userId');
  }
}
