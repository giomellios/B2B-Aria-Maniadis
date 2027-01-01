import { getOrderByCode } from "@/features/checkout/services/checkout.service";
import { Button, Card, CardContent, CardHeader, CardTitle, Separator } from "@/design-system";
import { Check } from "@/design-system/icons";
import { Link } from "@/lib/i18n/navigation";
import { getOrderPaymentInstructions } from "@/lib/queries/payment-instructions";
import { getT } from "@/lib/i18n/server";
import Image from "next/image";
import { Price } from "@/components/shared/price";
import { LineComment } from "@/components/shared/line-comment";
import { OrderGrandTotal, OrderTotalsBreakdown } from "@/components/shared/order-totals";
import { PaymentInstructions } from "@/components/shared/payment-instructions";
import { notFound } from "next/navigation";

import { formatCityLine, getOrderLineImagePreview } from "@/lib/utils";
import { requireActiveCustomer } from "@/features/auth/server";

export async function OrderConfirmation({
  params,
}: PageProps<"/[locale]/order-confirmation/[code]">) {
  const [{ code }, t] = await Promise.all([params, getT()]);
  await requireActiveCustomer(`/order-confirmation/${code}`);
  let order;

  try {
    order = await getOrderByCode(code);
  } catch {
    notFound();
  }

  if (!order) {
    notFound();
  }

  const paymentInstructions = await getOrderPaymentInstructions(code);

  return (
    <div className="frame mt-header pt-8 pb-20">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <span className="mx-auto mb-6 flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground animate-in zoom-in-50 fade-in-0 duration-500">
            <Check className="size-8" weight="bold" />
          </span>
          <h1 className="display text-[1.75rem] md:text-[2rem] mb-3 animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-both delay-150 duration-500">
            {t.orderConfirmation.title}
          </h1>
          <p className="text-muted-foreground">
            {t.orderConfirmation.thanks} <span className="font-semibold">{order.code}</span>
          </p>
        </div>

        {paymentInstructions && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>{t.paymentInstructions.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <PaymentInstructions
                text={paymentInstructions.text}
                reference={paymentInstructions.reference}
              />
            </CardContent>
          </Card>
        )}

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>{t.orderConfirmation.items}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {order.lines.map((line) => {
              const imagePreview = getOrderLineImagePreview(line.productVariant);
              return (
                <div key={line.id} className="flex gap-4 sm:items-center">
                  {imagePreview && (
                    <div className="flex-shrink-0">
                      <Image
                        src={imagePreview}
                        alt={line.productVariant.name}
                        width={80}
                        height={80}
                        className="rounded object-cover h-20 w-20 object-center"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
                    <div className="min-w-0 flex-1 wrap-anywhere">
                      <p className="font-medium">{line.productVariant.product.name}</p>
                      {line.productVariant.name !== line.productVariant.product.name && (
                        <p className="text-sm text-muted-foreground">{line.productVariant.name}</p>
                      )}
                      <LineComment comment={line.customFields?.comment} label={t.common.comment} />
                    </div>
                    {/* On a phone: one row under the name */}
                    <div className="mt-2 flex items-baseline justify-between gap-4 sm:contents">
                      <div className="flex items-baseline gap-2 sm:block sm:w-16 sm:text-center">
                        <p className="text-sm text-muted-foreground">{t.common.qty}</p>
                        <p className="font-medium">{line.quantity}</p>
                      </div>
                      <div className="text-right sm:w-24">
                        <p className="font-semibold">
                          <Price value={line.linePrice} currencyCode={order.currencyCode} />
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            <Separator />

            <OrderTotalsBreakdown order={order} shippingFallback="—" />

            <Separator />

            <OrderGrandTotal order={order} />
          </CardContent>
        </Card>

        {order.shippingAddress && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>{t.orderConfirmation.shippingAddress}</CardTitle>
            </CardHeader>
            <CardContent className="wrap-anywhere">
              <p className="font-medium">{order.shippingAddress.fullName}</p>
              <p className="text-sm text-muted-foreground mt-1">
                {order.shippingAddress.streetLine1}
                {order.shippingAddress.streetLine2 && `, ${order.shippingAddress.streetLine2}`}
              </p>
              <p className="text-sm text-muted-foreground">
                {formatCityLine(order.shippingAddress)}
              </p>
              <p className="text-sm text-muted-foreground">{order.shippingAddress.country}</p>
              {order.customFields?.carrierDetails && (
                <p className="mt-3 whitespace-pre-wrap text-sm">
                  <span className="font-medium">{t.checkout.review.carrier}:</span>{" "}
                  {order.customFields.carrierDetails}
                </p>
              )}
            </CardContent>
          </Card>
        )}

        <div className="flex gap-4">
          <Button asChild className="flex-1">
            <Link href="/">{t.orderConfirmation.continueShopping}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
