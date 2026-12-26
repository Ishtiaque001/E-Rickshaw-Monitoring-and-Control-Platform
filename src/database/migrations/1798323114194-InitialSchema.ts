import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1798323114194 implements MigrationInterface {
    name = 'InitialSchema1798323114194'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."users_role_enum" AS ENUM('ADMIN', 'OPERATOR', 'VERIFIER')`);
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(100) NOT NULL, "email" character varying(150) NOT NULL, "passwordHash" character varying(255) NOT NULL, "role" "public"."users_role_enum" NOT NULL, "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."rickshaws_status_enum" AS ENUM('ACTIVE', 'INACTIVE')`);
        await queryRunner.query(`CREATE TABLE "rickshaws" ("id" SERIAL NOT NULL, "ownerId" integer NOT NULL, "registrationNumber" character varying NOT NULL, "model" character varying NOT NULL, "chassisNumber" character varying NOT NULL, "status" "public"."rickshaws_status_enum" NOT NULL DEFAULT 'ACTIVE', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_fec5596514b5aa78513477ebc8a" UNIQUE ("registrationNumber"), CONSTRAINT "UQ_c14bf030f02042dc3fb25ef5795" UNIQUE ("chassisNumber"), CONSTRAINT "PK_6be1419a54a37d7210ead601d22" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "owners" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "phone" character varying NOT NULL, "address" character varying NOT NULL, "identityDocumentReference" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_f9635fa45f0cc7d71023abb3307" UNIQUE ("phone"), CONSTRAINT "PK_42838282f2e6b216301a70b02d6" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."applications_status_enum" AS ENUM('PENDING', 'APPROVED', 'REJECTED')`);
        await queryRunner.query(`CREATE TABLE "applications" ("id" SERIAL NOT NULL, "status" "public"."applications_status_enum" NOT NULL DEFAULT 'PENDING', "rejectionReason" character varying(500), "submittedAt" TIMESTAMP NOT NULL DEFAULT now(), "driverId" integer NOT NULL, "rickshawId" integer NOT NULL, "submittedBy" uuid NOT NULL, "reviewedBy" uuid, CONSTRAINT "PK_938c0a27255637bde919591888f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "drivers" ("id" SERIAL NOT NULL, "name" character varying(50) NOT NULL, "phone" character varying(14) NOT NULL, "dateOfBirth" date NOT NULL, "address" character varying(105) NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_92ab3fb69e566d3eb0cae896047" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "documents" ("id" SERIAL NOT NULL, "documentType" character varying(100) NOT NULL, "filePath" character varying(500) NOT NULL, "mimeType" character varying(100) NOT NULL, "uploadedAt" TIMESTAMP NOT NULL DEFAULT now(), "applicationId" integer NOT NULL, CONSTRAINT "PK_ac51aa5181ee2036f5ca482857c" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "verification_logs" ("id" SERIAL NOT NULL, "licenseId" integer NOT NULL, "verifiedBy" uuid, "result" character varying NOT NULL, "verifiedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d353f16b3180c814a5975175a04" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."licenses_status_enum" AS ENUM('ACTIVE', 'SUSPENDED', 'CANCELLED')`);
        await queryRunner.query(`CREATE TABLE "licenses" ("id" SERIAL NOT NULL, "applicationId" integer NOT NULL, "licenseNumber" character varying NOT NULL, "verificationToken" character varying NOT NULL, "issueDate" date NOT NULL, "expiryDate" date NOT NULL, "status" "public"."licenses_status_enum" NOT NULL DEFAULT 'ACTIVE', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_2968fad70ef3218b780d0f076d2" UNIQUE ("applicationId"), CONSTRAINT "UQ_aacb93d314da71416e0fa211015" UNIQUE ("licenseNumber"), CONSTRAINT "UQ_68a6e509cdccc60ca42cffbf96f" UNIQUE ("verificationToken"), CONSTRAINT "PK_da5021501ce80efa03de6f40086" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."audit_logs_actorrole_enum" AS ENUM('ADMIN', 'OPERATOR', 'VERIFIER')`);
        await queryRunner.query(`CREATE TYPE "public"."audit_logs_action_enum" AS ENUM('USER_CREATED', 'USER_UPDATED', 'USER_ACTIVATED', 'USER_DEACTIVATED')`);
        await queryRunner.query(`CREATE TABLE "audit_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "actorId" uuid NOT NULL, "actorRole" "public"."audit_logs_actorrole_enum" NOT NULL, "action" "public"."audit_logs_action_enum" NOT NULL, "targetType" character varying(100) NOT NULL, "targetId" character varying(100) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_audit_logs_target" ON "audit_logs"  ("targetType", "targetId") `);
        await queryRunner.query(`CREATE INDEX "IDX_audit_logs_actor_created_at" ON "audit_logs"  ("actorId", "createdAt") `);
        await queryRunner.query(`CREATE INDEX "IDX_audit_logs_created_at" ON "audit_logs"  ("createdAt") `);
        await queryRunner.query(`ALTER TABLE "rickshaws" ADD CONSTRAINT "FK_47aca46140b0894aa150aacf6d0" FOREIGN KEY ("ownerId") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "applications" ADD CONSTRAINT "FK_bbccc3c314e4ef0b89007e89f52" FOREIGN KEY ("driverId") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "applications" ADD CONSTRAINT "FK_47bdc8d6f807fe3212ff1e1dc04" FOREIGN KEY ("rickshawId") REFERENCES "rickshaws"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "applications" ADD CONSTRAINT "FK_f47ebe0f36f75031e0e043d1a82" FOREIGN KEY ("submittedBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "applications" ADD CONSTRAINT "FK_077ecc9d7f07204395289a05882" FOREIGN KEY ("reviewedBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "documents" ADD CONSTRAINT "FK_a46d9e1edf44fe362a14bd5344d" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "verification_logs" ADD CONSTRAINT "FK_df4ebe2e5389b287d453bfde3d3" FOREIGN KEY ("licenseId") REFERENCES "licenses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "verification_logs" ADD CONSTRAINT "FK_9223ae947ec841fd9682ac30628" FOREIGN KEY ("verifiedBy") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "licenses" ADD CONSTRAINT "FK_2968fad70ef3218b780d0f076d2" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "licenses" DROP CONSTRAINT "FK_2968fad70ef3218b780d0f076d2"`);
        await queryRunner.query(`ALTER TABLE "verification_logs" DROP CONSTRAINT "FK_9223ae947ec841fd9682ac30628"`);
        await queryRunner.query(`ALTER TABLE "verification_logs" DROP CONSTRAINT "FK_df4ebe2e5389b287d453bfde3d3"`);
        await queryRunner.query(`ALTER TABLE "documents" DROP CONSTRAINT "FK_a46d9e1edf44fe362a14bd5344d"`);
        await queryRunner.query(`ALTER TABLE "applications" DROP CONSTRAINT "FK_077ecc9d7f07204395289a05882"`);
        await queryRunner.query(`ALTER TABLE "applications" DROP CONSTRAINT "FK_f47ebe0f36f75031e0e043d1a82"`);
        await queryRunner.query(`ALTER TABLE "applications" DROP CONSTRAINT "FK_47bdc8d6f807fe3212ff1e1dc04"`);
        await queryRunner.query(`ALTER TABLE "applications" DROP CONSTRAINT "FK_bbccc3c314e4ef0b89007e89f52"`);
        await queryRunner.query(`ALTER TABLE "rickshaws" DROP CONSTRAINT "FK_47aca46140b0894aa150aacf6d0"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_audit_logs_created_at"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_audit_logs_actor_created_at"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_audit_logs_target"`);
        await queryRunner.query(`DROP TABLE "audit_logs"`);
        await queryRunner.query(`DROP TYPE "public"."audit_logs_action_enum"`);
        await queryRunner.query(`DROP TYPE "public"."audit_logs_actorrole_enum"`);
        await queryRunner.query(`DROP TABLE "licenses"`);
        await queryRunner.query(`DROP TYPE "public"."licenses_status_enum"`);
        await queryRunner.query(`DROP TABLE "verification_logs"`);
        await queryRunner.query(`DROP TABLE "documents"`);
        await queryRunner.query(`DROP TABLE "drivers"`);
        await queryRunner.query(`DROP TABLE "applications"`);
        await queryRunner.query(`DROP TYPE "public"."applications_status_enum"`);
        await queryRunner.query(`DROP TABLE "owners"`);
        await queryRunner.query(`DROP TABLE "rickshaws"`);
        await queryRunner.query(`DROP TYPE "public"."rickshaws_status_enum"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TYPE "public"."users_role_enum"`);
    }

}
