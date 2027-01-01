"use server";

import { query } from "@/lib/api/client";
import { getRequestT } from "@/lib/i18n/server";
import { addToCart } from "@/features/cart/services/cart.actions";
import { getActiveOrder } from "@/features/cart/services/cart.service";
import { OrderAgainQuery } from "@/features/cart/services/queries";
import type { ReorderReport } from "@/features/cart/utils/reorder-report";

/**
 * Adds every line of one of the customer's past orders (with its comment) to the cart, next to what
 * is already in it. Returns null when the order could not be read.
 */
export async function orderAgain(orderCode: string): Promise<ReorderReport | null> {
  const t = await getRequestT();
  let order;
  try {
    const { data } = await query(OrderAgainQuery, { code: orderCode }, { useAuthToken: true });
    order = data.orderByCode;
  } catch {
    return null;
  }
  if (!order) return null;

  const report: ReorderReport = { cartCode: null, added: 0, asked: 0, problems: [] };
  // One at a time, so every line lands on the same order (the first call may open it).
  for (const line of order.lines) {
    const { id, productVariant, customFields } = line;
    // Cancelling an order sets its quantities to 0.
    const quantity = order.state === "Cancelled" ? line.orderPlacedQuantity : line.quantity;
    if (quantity < 1) continue;
    const answer = await addToCart(productVariant.id, quantity, customFields?.comment ?? undefined);
    report.asked += quantity;
    report.added += answer.added;
    if (answer.success) continue;
    report.problems.push({
      lineId: id,
      label: `${productVariant.product.name} (${productVariant.sku})`,
      // A deleted or disabled product makes the request itself fail, which only says "could not add".
      message:
        !answer.error || answer.error === t.product.addError
          ? t.account.orders.againUnavailable
          : answer.error,
    });
  }
  if (report.added && report.problems.length) {
    report.cartCode = await getActiveOrder().then(
      (order) => order?.code ?? null,
      () => null
    );
  }
  return report;
}
