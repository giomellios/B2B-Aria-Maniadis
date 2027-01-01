import { EntityHydrator, OrderStateTransitionEvent } from "@vendure/core";
import {
  EmailEventListener,
  shippingLinesWithMethod,
  transformOrderLineAssetUrls,
} from "@vendure/email-plugin";

import { PaymentInstructionsService } from "../services/payment-instructions.service";

/**
 * Replaces Vendure's `orderConfirmationHandler`, which only emails the customer once the payment is
 * settled. Here every payment is offline: the order is placed with an authorized payment that the
 * admin settles after the money has arrived, so the customer would get the bank details too late.
 *
 * This one sends the email when the order is placed, with the payment method's instructions, and not
 * a second time when the admin settles the payment.
 */
export const orderConfirmationEmailHandler = new EmailEventListener("order-confirmation")
  .on(OrderStateTransitionEvent)
  .filter(
    ({ fromState, toState, order }) =>
      fromState === "ArrangingPayment" &&
      (toState === "PaymentAuthorized" || toState === "PaymentSettled") &&
      !!order.customer
  )
  .loadData(async ({ event, injector }) => {
    const { ctx, order } = event;
    await injector.get(EntityHydrator).hydrate(ctx, order, {
      relations: ["lines.featuredAsset", "shippingLines.shippingMethod"],
    });
    transformOrderLineAssetUrls(ctx, order, injector);
    const instructions = await injector.get(PaymentInstructionsService).forUnpaidOrder(ctx, order);
    return {
      shippingLines: shippingLinesWithMethod(order),
      paymentInstructionLines: instructions?.split(/\r?\n/) ?? [],
    };
  })
  .setRecipient((event) => event.order.customer!.emailAddress)
  .setFrom("{{ fromAddress }}")
  .setSubject("Order confirmation for #{{ order.code }}")
  .setTemplateVars((event) => ({
    order: event.order,
    shippingLines: event.data.shippingLines,
    paymentInstructionLines: event.data.paymentInstructionLines,
  }));
