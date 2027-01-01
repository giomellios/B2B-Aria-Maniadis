import { Price } from "@/components/shared/price";
import { Msg } from "@/lib/i18n/msg";

export type OrderTotalsData = {
  currencyCode: string;
  subTotal: number;
  /** Delivery cost after any discount on it. */
  shipping: number;
  /** One per chosen delivery method, with its price before discounts; empty until one is chosen. */
  shippingLines?: ReadonlyArray<{ price: number }> | null;
  totalWithTax: number;
  taxSummary?: ReadonlyArray<{
    description: string;
    taxRate: number;
    taxTotal: number;
  }> | null;
  discounts?: ReadonlyArray<{
    description: string;
    amount: number;
  }> | null;
};

/** One row per VAT rate. Zero amounts are left out, unless there is no VAT at all. */
function getVatRows(order: OrderTotalsData) {
  const rows: { rate: number; total: number }[] = [];
  for (const { taxRate, taxTotal } of order.taxSummary ?? []) {
    const row = rows.find((r) => r.rate === taxRate);
    if (row) row.total += taxTotal;
    else rows.push({ rate: taxRate, total: taxTotal });
  }
  const charged = rows.filter((row) => row.total !== 0);
  if (charged.length > 0) return charged;
  // A single 0 row: hiding it would also hide a problem in the tax settings.
  return [rows[0] ?? { rate: 0, total: 0 }];
}

/**
 * Subtotal, discount, shipping and VAT rows shared by the cart, checkout and order pages.
 * Wholesale prices are shown without VAT; VAT is added here, one row per rate, and the grand total
 * (OrderGrandTotal) includes it. Rows add up: subtotal + discounts + shipping + VAT = total.
 */
export function OrderTotalsBreakdown({
  order,
  shippingFallback,
  className = "space-y-2",
}: {
  order: OrderTotalsData;
  /** Shown instead of the shipping price while no shipping method is set. */
  shippingFallback: string;
  className?: string;
}) {
  const shippingLines = order.shippingLines ?? [];
  const discountTotal = (order.discounts ?? []).reduce((sum, { amount }) => sum + amount, 0);
  // order.subTotal and order.shipping already include the discounts, which have rows of their own
  // below: show both as they were before them.
  const shipping =
    shippingLines.length > 0
      ? shippingLines.reduce((sum, { price }) => sum + price, 0)
      : order.shipping;
  const subTotal = order.subTotal + order.shipping - discountTotal - shipping;

  return (
    <div className={className}>
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">
          <Msg k="common.subtotalNet" />
        </span>
        <span>
          <Price value={subTotal} currencyCode={order.currencyCode} />
        </span>
      </div>
      {order.discounts?.map((discount, index) => (
        <div key={index} className="flex justify-between text-sm text-success">
          <span>{discount.description}</span>
          <span>
            <Price value={discount.amount} currencyCode={order.currencyCode} />
          </span>
        </div>
      ))}
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">
          <Msg k="common.shippingNet" />
        </span>
        <span>
          {shipping > 0 ? (
            <Price value={shipping} currencyCode={order.currencyCode} />
          ) : shippingLines.length > 0 ? (
            <Msg k="common.free" />
          ) : (
            shippingFallback
          )}
        </span>
      </div>
      {getVatRows(order).map((row) => (
        <div key={row.rate} className="flex justify-between text-sm">
          <span className="text-muted-foreground">
            <Msg k="common.vat" /> {row.rate}%
          </span>
          <span>
            <Price value={row.total} currencyCode={order.currencyCode} />
          </span>
        </div>
      ))}
    </div>
  );
}

export function OrderGrandTotal({ order }: { order: OrderTotalsData }) {
  return (
    <div className="flex justify-between font-semibold text-lg">
      <span>
        <Msg k="common.totalWithVat" />
      </span>
      <span>
        <Price value={order.totalWithTax} currencyCode={order.currencyCode} />
      </span>
    </div>
  );
}
