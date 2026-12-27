import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserSessionVersion1798374000000
  implements MigrationInterface
{
  name = 'AddUserSessionVersion1798374000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD "sessionVersion" integer NOT NULL DEFAULT 0
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users" DROP COLUMN "sessionVersion"
    `);
  }
}