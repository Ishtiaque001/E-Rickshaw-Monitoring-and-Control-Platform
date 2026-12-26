import { MigrationInterface, QueryRunner } from "typeorm";

export class AddDatabaseIndexes1798323480636 implements MigrationInterface {
    name = 'AddDatabaseIndexes1798323480636'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE INDEX "IDX_rickshaw_owner" ON "rickshaws"  ("ownerId") `);
        await queryRunner.query(`CREATE INDEX "IDX_application_rickshaw" ON "applications"  ("rickshawId") `);
        await queryRunner.query(`CREATE INDEX "IDX_application_driver" ON "applications"  ("driverId") `);
        await queryRunner.query(`CREATE INDEX "IDX_application_submitted_at" ON "applications"  ("submittedAt") `);
        await queryRunner.query(`CREATE INDEX "IDX_application_status_date" ON "applications"  ("status", "submittedAt") `);
        await queryRunner.query(`CREATE INDEX "IDX_document_application" ON "documents"  ("applicationId") `);
        await queryRunner.query(`CREATE INDEX "IDX_verification_license" ON "verification_logs"  ("licenseId") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_verification_license"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_document_application"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_application_status_date"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_application_submitted_at"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_application_driver"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_application_rickshaw"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_rickshaw_owner"`);
    }

}
