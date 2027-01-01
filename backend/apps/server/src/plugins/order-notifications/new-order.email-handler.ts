import { EntityHydrator, OrderPlacedEvent, PaymentMethodService } from "@vendure/core";
import { EmailEventListener } from "@vendure/email-plugin";

import "../checkout-options/types";
import "../facet-comments/types";

export interface NewOrderEmailOptions {
  /** Who gets the email: one address, or several separated by commas. */
  recipient: string;
  /** Public address of the Dashboard, for the "open the order" button; without it there is none. */
  dashboardUrl?: string;
}

/**
 * "New order" email to the shop, sent once, when a customer places an order (not again when an
 * administrator settles the payment). Register it in the EmailPlugin's `handlers`
 * (vendure-config.ts); the template is `new-order/body.hbs`.
 *
 * Always Greek, like the Dashboard alert. Only product names and the shipping and payment method
 * names follow the language the customer ordered in.
 */
export const createNewOrderEmailHandler = ({ recipient, dashboardUrl }: NewOrderEmailOptions) =>
  new EmailEventListener("new-order")
    .on(OrderPlacedEvent)
    .loadData(async ({ event: { ctx, order }, injector }) => {
      await injector.get(EntityHydrator).hydrate(ctx, order, {
        relations: ["customer", "payments", "lines.productVariant", "shippingLines.shippingMethod"],
      });
      const { items: paymentMethods } = await injector.get(PaymentMethodService).findAll(ctx);
      const nameOf = (code: string) => paymentMethods.find((m) => m.code === code)?.name || code;
      return {
        paymentMethods: order.payments
          .filter((p) => p.state === "Authorized" || p.state === "Settled")
          .map((p) => nameOf(p.method))
          .join(", "),
      };
    })
    .setRecipient(() => recipient)
    .setFrom("{{ fromAddress }}")
    // Triple braces: a subject is plain text, so "&" in a company name must not become "&amp;".
    .setSubject("Νέα παραγγελία {{{ order.code }}}{{#if who}} από {{{ who }}}{{/if}}")
    .setTemplateVars(({ order, data }) => {
      const { customer } = order;
      const contactName = `${customer?.firstName ?? ""} ${customer?.lastName ?? ""}`.trim();
      return {
        order,
        contactName,
        who: customer?.customFields.company?.trim() || contactName,
        shippingMethods: order.shippingLines
          .map((line) => line.shippingMethod?.name)
          .filter(Boolean)
          .join(", "),
        paymentMethods: data.paymentMethods,
        orderUrl: dashboardUrl && `${dashboardUrl.replace(/\/+$/, "")}/orders/${order.id}`,
      };
    });
