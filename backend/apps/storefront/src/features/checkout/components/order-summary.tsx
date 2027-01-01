"use client";

import Image from "next/image";
import { Card, CardContent, CardHeader, CardTitle, Separator } from "@/design-system";
import { OrderLine } from "@/features/checkout/types";
import { useCheckout } from "@/features/checkout/hooks/use-checkout";
import { Price } from "@/components/shared/price";
import { LineComment } from "@/components/shared/line-comment";
import { OrderGrandTotal, OrderTotalsBreakdown } from "@/components/shared/order-totals";

import { getOrderLineImagePreview } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";

export default function OrderSummary() {
  const { order } = useCheckout();
  const t = useT();
  return (
    <Card className="sticky top-sticky">
      <CardHeader>
        <CardTitle>{t.checkout.summary}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3">
          {order.lines.map((line: OrderLine) => {
            const imagePreview = getOrderLineImagePreview(line.productVariant);
            return (
              <div key={line.id} className="flex gap-3">
                {imagePreview && (
                  <div className="h-15 w-15 flex-shrink-0 overflow-hidden rounded bg-white ring-1 ring-border">
                    <Image
                      src={imagePreview}
                      alt={line.productVariant.name}
                      width={60}
                      height={60}
                      className="h-full w-full object-contain p-0.5"
                    />
                  </div>
                )}
                <div className="flex-1 min-w-0 wrap-anywhere">
                  <p className="text-sm font-medium line-clamp-2">
                    {line.productVariant.product.name}
                  </p>
                  {line.productVariant.name !== line.productVariant.product.name && (
                    <p className="text-xs text-muted-foreground">{line.productVariant.name}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {t.common.qty}: {line.quantity}
                  </p>
                  <LineComment
                    comment={line.customFields?.comment}
                    label={t.common.comment}
                    className="text-xs"
                  />
                </div>
                <div className="text-sm font-medium">
                  <Price value={line.linePrice} currencyCode={order.currencyCode} />
                </div>
              </div>
            );
          })}
        </div>

        <Separator />

        <OrderTotalsBreakdown order={order} shippingFallback={t.checkout.shippingToBeCalculated} />

        <Separator />

        <OrderGrandTotal order={order} />
      </CardContent>
    </Card>
  );
}
