import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDriverOwner1798374100000 implements MigrationInterface {
  name = 'AddDriverOwner1798374100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // Existing drivers have no reliable ownership record. Leave them unassigned.
    await queryRunner.query('ALTER TABLE "drivers" ADD "ownerId" integer');
    await queryRunner.query(
      'ALTER TABLE "drivers" ADD CONSTRAINT "FK_driver_owner" FOREIGN KEY ("ownerId") REFERENCES "owners"("id") ON DELETE RESTRICT',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_driver_owner" ON "drivers" ("ownerId")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX "IDX_driver_owner"');
    await queryRunner.query(
      'ALTER TABLE "drivers" DROP CONSTRAINT "FK_driver_owner"',
    );
    await queryRunner.query('ALTER TABLE "drivers" DROP COLUMN "ownerId"');
  }
}
