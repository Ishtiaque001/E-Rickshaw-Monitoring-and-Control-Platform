import { MigrationInterface, QueryRunner } from "typeorm";

export class AddOwnerAccounts1798334181936 implements MigrationInterface {
    name = 'AddOwnerAccounts1798334181936'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "owners" ADD "userId" uuid`);
        await queryRunner.query(`ALTER TABLE "owners" ADD CONSTRAINT "UQ_e0019fb373f92b703efc13c90af" UNIQUE ("userId")`);
        await queryRunner.query(`ALTER TYPE "public"."users_role_enum" ADD VALUE 'OWNER'`);
        await queryRunner.query(`ALTER TYPE "public"."audit_logs_actorrole_enum" ADD VALUE 'OWNER'`);
        await queryRunner.query(`ALTER TABLE "owners" ADD CONSTRAINT "FK_e0019fb373f92b703efc13c90af" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "owners" DROP CONSTRAINT "FK_e0019fb373f92b703efc13c90af"`);
        await queryRunner.query(`CREATE TYPE "public"."audit_logs_actorrole_enum_old" AS ENUM('ADMIN', 'OPERATOR', 'VERIFIER')`);
        await queryRunner.query(`ALTER TABLE "audit_logs" ALTER COLUMN "actorRole" TYPE "public"."audit_logs_actorrole_enum_old" USING "actorRole"::"text"::"public"."audit_logs_actorrole_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."audit_logs_actorrole_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."audit_logs_actorrole_enum_old" RENAME TO "audit_logs_actorrole_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."users_role_enum_old" AS ENUM('ADMIN', 'OPERATOR', 'VERIFIER')`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "role" TYPE "public"."users_role_enum_old" USING "role"::"text"::"public"."users_role_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."users_role_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."users_role_enum_old" RENAME TO "users_role_enum"`);
        await queryRunner.query(`ALTER TABLE "owners" DROP CONSTRAINT "UQ_e0019fb373f92b703efc13c90af"`);
        await queryRunner.query(`ALTER TABLE "owners" DROP COLUMN "userId"`);
    }

}
