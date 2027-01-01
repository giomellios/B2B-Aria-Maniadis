import { Injectable } from "@nestjs/common";
import {
  ID,
  Order,
  Payment,
  PaymentMethod,
  RequestContext,
  TransactionalConnection,
  Translation,
} from "@vendure/core";

import "../types";

/**
 * The "how to pay" text of a payment method (PaymentMethod.customFields.paymentInstructions), e.g.
 * the shop's bank account for bank deposits.
 */
@Injectable()
export class PaymentInstructionsService {
  constructor(private connection: TransactionalConnection) {}

  /** The instructions of one payment method, or null when the shop has not written any. */
  async forPaymentMethod(ctx: RequestContext, paymentMethodId: ID): Promise<string | null> {
    return this.findInstructions(ctx, { id: paymentMethodId });
  }

  /**
   * The instructions for an order the customer still has to pay: its payment is authorized (order
   * placed) but not settled by the shop yet. Null once it is settled or cancelled.
   */
  async forUnpaidOrder(ctx: RequestContext, order: Order): Promise<string | null> {
    if (order.state === "Cancelled") {
      return null;
    }
    const payment = await this.connection.getRepository(ctx, Payment).findOne({
      where: { order: { id: order.id }, state: "Authorized" },
      order: { id: "DESC" },
    });
    return payment ? this.findInstructions(ctx, { code: payment.method }) : null;
  }

  private async findInstructions(
    ctx: RequestContext,
    where: { id: ID } | { code: string }
  ): Promise<string | null> {
    const method = await this.connection.getRepository(ctx, PaymentMethod).findOne({
      where: { ...where, channels: { id: ctx.channelId } },
      relations: { translations: true },
    });
    return method ? this.pickTranslation(ctx, method.translations) : null;
  }

  /**
   * The text in the customer's language, else the shop's default language, else any language that
   * has one: an account number in the wrong language is better than none.
   */
  private pickTranslation(
    ctx: RequestContext,
    translations: Array<Translation<PaymentMethod>>
  ): string | null {
    const text = (translation?: Translation<PaymentMethod>) =>
      translation?.customFields?.paymentInstructions?.trim() || null;
    const inLanguage = (languageCode: string) =>
      text(translations.find((translation) => translation.languageCode === languageCode));
    return (
      inLanguage(ctx.languageCode) ??
      inLanguage(ctx.channel.defaultLanguageCode) ??
      translations.map(text).find((value) => value !== null) ??
      null
    );
  }
}
