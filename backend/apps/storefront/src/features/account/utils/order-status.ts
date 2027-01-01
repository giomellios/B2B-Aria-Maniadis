import type { Dictionary } from "@/lib/i18n/dictionaries";

interface PaymentData {
  method: string;
  state: string;
}

export interface OrderStatusData {
  state: string;
  payments?: ReadonlyArray<PaymentData> | null;
}

export function paymentMethodLabel(t: Dictionary, payment: PaymentData): string {
  return t.account.order.paymentMethods[payment.method] ?? payment.method;
}

/** What the payment is waiting for, or how it ended, in the customer's words. */
export function paymentStatusLabel(
  t: Dictionary,
  payment: PaymentData,
  orderState: string
): string {
  const { awaitingPayment, paymentStates } = t.account.order;
  if (payment.state === "Authorized") {
    // Cancelling an order can leave its payment Authorized: don't ask for that money any more.
    if (orderState === "Cancelled") return paymentStates.Cancelled;
    return awaitingPayment[payment.method] ?? paymentStates.Authorized;
  }
  return paymentStates[payment.state] ?? payment.state;
}

/** Status of an order; while it isn't paid, what it waits for depends on the payment method. */
export function orderStatusLabel(t: Dictionary, order: OrderStatusData): string {
  if (order.state === "PaymentAuthorized") {
    const method = order.payments?.find((payment) => payment.state === "Authorized")?.method;
    const awaiting = method && t.account.order.awaitingPayment[method];
    if (awaiting) return awaiting;
  }
  return t.orderStatus[order.state] ?? order.state;
}
