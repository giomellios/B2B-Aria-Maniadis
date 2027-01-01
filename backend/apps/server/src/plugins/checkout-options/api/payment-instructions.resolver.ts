import { Parent, ResolveField, Resolver } from "@nestjs/graphql";
import { Ctx, ID, Order, RequestContext } from "@vendure/core";

import { PaymentInstructionsService } from "../services/payment-instructions.service";

export interface OrderPaymentInstructions {
  text: string;
  reference: string;
}

/** Shop API `PaymentMethodQuote.paymentInstructions`: shown when the customer picks the method. */
@Resolver("PaymentMethodQuote")
export class PaymentMethodInstructionsShopResolver {
  constructor(private paymentInstructionsService: PaymentInstructionsService) {}

  @ResolveField()
  paymentInstructions(
    @Ctx() ctx: RequestContext,
    @Parent() method: { id: ID }
  ): Promise<string | null> {
    return this.paymentInstructionsService.forPaymentMethod(ctx, method.id);
  }
}

/**
 * Shop API `Order.paymentInstructions`. Like `Order.tracking`, it adds no access: the Order is only
 * reachable through queries that already check the customer owns it.
 */
@Resolver("Order")
export class OrderPaymentInstructionsShopResolver {
  constructor(private paymentInstructionsService: PaymentInstructionsService) {}

  @ResolveField()
  async paymentInstructions(
    @Ctx() ctx: RequestContext,
    @Parent() order: Order
  ): Promise<OrderPaymentInstructions | null> {
    const text = await this.paymentInstructionsService.forUnpaidOrder(ctx, order);
    return text ? { text, reference: order.code } : null;
  }
}
