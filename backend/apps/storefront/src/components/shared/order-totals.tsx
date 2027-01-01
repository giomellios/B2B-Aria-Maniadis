import { Price } from "@/components/shared/price";
import { Msg } from "@/lib/i18n/msg";

export type OrderTotalsData = {
  currencyCode: string;
  subTotal: number;
  shipping: number;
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

/**
 * Subtotal, discount, shipping and VAT rows shared by the cart, checkout and order pages.
 * Wholesale prices are shown without VAT; VAT is added here, one row per rate, and the grand total
 * (OrderGrandTotal) includes it. Rows add up: subtotal + shipping + VAT = total.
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
  const vatRows = (order.taxSummary ?? []).reduce<{ rate: number; total: number }[]>(
    (rows, { taxRate, taxTotal }) => {
      const row = rows.find((r) => r.rate === taxRate);
      if (row) row.total += taxTotal;
      else rows.push({ rate: taxRate, total: taxTotal });
      return rows;
    },
    []
  );
  if (vatRows.length === 0) vatRows.push({ rate: 0, total: 0 });

  return (
    <div className={className}>
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">
          <Msg k="common.subtotalNet" />
        </span>
        <span>
          <Price value={order.subTotal} currencyCode={order.currencyCode} />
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
          {order.shipping > 0 ? (
            <Price value={order.shipping} currencyCode={order.currencyCode} />
          ) : (
            shippingFallback
          )}
        </span>
      </div>
      {vatRows.map((row) => (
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
