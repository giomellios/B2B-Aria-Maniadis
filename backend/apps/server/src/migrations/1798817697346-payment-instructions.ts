import { MigrationInterface, QueryRunner } from "typeorm";

export class PaymentInstructions1798817697346 implements MigrationInterface {
  // CheckoutOptionsPlugin: the translated PaymentMethod.customFields.paymentInstructions. Additive
  // only. IF NOT EXISTS keeps it safe on databases updated by `synchronize` in dev.

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "payment_method_translation" ADD COLUMN IF NOT EXISTS "customFieldsPaymentinstructions" text`,
      undefined
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "payment_method_translation" DROP COLUMN IF EXISTS "customFieldsPaymentinstructions"`,
      undefined
    );
  }
}
