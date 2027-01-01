import type { Metadata } from "next";
import { ChevronLeft } from "@/design-system/icons";
import { connection } from "next/server";
import { getOrderDetail, OrderPrint } from "@/features/account/server";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Separator,
} from "@/design-system";
import Image from "next/image";
import { getActiveCustomerCustomFields, requireActiveCustomer } from "@/features/auth/server";
import { notFound } from "next/navigation";
import { getOrderPaymentInstructions } from "@/lib/queries/payment-instructions";
import { getLocale, getT } from "@/lib/i18n/server";
import { format } from "@/lib/i18n/dictionaries";
import { Price } from "@/components/shared/price";
import { LineComment } from "@/components/shared/line-comment";
import {
  OrderStatusBadge,
  OrderTracking,
  paymentMethodLabel,
  paymentStatusLabel,
  PrintButton,
  ReorderButton,
} from "@/features/account";
import { formatDate } from "@/lib/utils";
import { Link } from "@/lib/i18n/navigation";
import { getOrderLineImagePreview } from "@/lib/utils";
import { OrderGrandTotal, OrderTotalsBreakdown } from "@/components/shared/order-totals";
import { PaymentInstructions } from "@/components/shared/payment-instructions";

type OrderDetailPageProps = PageProps<"/[locale]/account/orders/[code]">;

export async function generateMetadata({ params }: OrderDetailPageProps): Promise<Metadata> {
  const [{ code }, t] = await Promise.all([params, getT()]);
  return {
    title: format(t.account.order.metaTitle, { code }),
  };
}

export default async function OrderDetailPage(props: PageProps<"/[locale]/account/orders/[code]">) {
  await connection();
  const params = await props.params;
  const { code } = params;
  const activeCustomer = await requireActiveCustomer(`/account/orders/${code}`);
  const [locale, dict] = await Promise.all([getLocale(), getT()]);
  const t = dict.account.order;

  const [order, customerFields, paymentInstructions] = await Promise.all([
    getOrderDetail(code),
    getActiveCustomerCustomFields(),
    getOrderPaymentInstructions(code),
  ]);

  if (!order || order.customer?.id !== activeCustomer.id) {
    return notFound();
  }

  return (
    <div>
      <OrderPrint order={order} customer={customerFields} />

      <div className="mb-6 print:hidden">
        <Button variant="ghost" size="sm" asChild className="mb-4">
          <Link href="/account/orders">
            <ChevronLeft className="h-4 w-4 mr-2" />
            {t.back}
          </Link>
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="display text-2xl wrap-anywhere">
              {format(t.title, { code: order.code })}
            </h1>
            <p className="text-muted-foreground mt-1">
              {format(t.placedOn, {
                date: formatDate(order.orderPlacedAt ?? order.createdAt, "long", locale),
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {!order.active && <ReorderButton orderCode={order.code} />}
            {!order.active && <PrintButton />}
            <OrderStatusBadge order={order} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
        {/* Left Column - Order Items and Totals */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order Items */}
          <Card>
            <CardHeader>
              <CardTitle>{t.items}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="@container space-y-4">
                {order.lines.map((line) => {
                  const imagePreview = getOrderLineImagePreview(line.productVariant);
                  return (
                    <div key={line.id} className="flex gap-4">
                      <div className="relative h-20 w-20 rounded-md overflow-hidden bg-secondary flex-shrink-0">
                        {imagePreview && (
                          <Image
                            src={imagePreview}
                            alt={line.productVariant.name}
                            fill
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 wrap-anywhere @md:flex @md:gap-4">
                        <div className="min-w-0 @md:flex-1">
                          <Link
                            href={`/product/${line.productVariant.product.slug}`}
                            className="font-medium hover:underline"
                          >
                            {line.productVariant.product.name}
                          </Link>
                          <p className="text-sm text-muted-foreground">
                            {line.productVariant.name}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {dict.common.sku}: {line.productVariant.sku}
                          </p>
                          <LineComment
                            comment={line.customFields?.comment}
                            label={dict.common.comment}
                          />
                        </div>
                        <div className="mt-2 flex flex-row-reverse items-baseline justify-between gap-3 @md:mt-0 @md:block @md:shrink-0 @md:text-right">
                          <p className="font-medium">
                            <Price value={line.linePrice} currencyCode={order.currencyCode} />
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {dict.common.qty}: {line.quantity} ×{" "}
                            <Price value={line.unitPrice} currencyCode={order.currencyCode} />
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Order Totals */}
          <Card>
            <CardHeader>
              <CardTitle>{t.summary}</CardTitle>
            </CardHeader>
            <CardContent>
              <OrderTotalsBreakdown order={order} shippingFallback="—" />
              <Separator className="my-3" />
              <OrderGrandTotal order={order} />
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Shipping, Billing, Payment */}
        <div className="space-y-6">
          {/* Shipping Address */}
          {order.shippingAddress && (
            <Card>
              <CardHeader>
                <CardTitle>{t.shippingAddress}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm wrap-anywhere">
                <p className="font-medium">{order.shippingAddress.fullName}</p>
                {order.shippingAddress.company && <p>{order.shippingAddress.company}</p>}
                <p>{order.shippingAddress.streetLine1}</p>
                {order.shippingAddress.streetLine2 && <p>{order.shippingAddress.streetLine2}</p>}
                <p>
                  {order.shippingAddress.city}, {order.shippingAddress.province}{" "}
                  {order.shippingAddress.postalCode}
                </p>
                <p>{order.shippingAddress.country}</p>
                {order.shippingAddress.phoneNumber && (
                  <p className="mt-2">{order.shippingAddress.phoneNumber}</p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Billing Address */}
          {order.billingAddress && (
            <Card>
              <CardHeader>
                <CardTitle>{t.billingAddress}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm wrap-anywhere">
                <p className="font-medium">{order.billingAddress.fullName}</p>
                {order.billingAddress.company && <p>{order.billingAddress.company}</p>}
                <p>{order.billingAddress.streetLine1}</p>
                {order.billingAddress.streetLine2 && <p>{order.billingAddress.streetLine2}</p>}
                <p>
                  {order.billingAddress.city}, {order.billingAddress.province}{" "}
                  {order.billingAddress.postalCode}
                </p>
                <p>{order.billingAddress.country}</p>
                {order.billingAddress.phoneNumber && (
                  <p className="mt-2">{order.billingAddress.phoneNumber}</p>
                )}
              </CardContent>
            </Card>
          )}

          {/* How to pay, until the shop has settled the payment */}
          {paymentInstructions && (
            <Card>
              <CardHeader>
                <CardTitle>{dict.paymentInstructions.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <PaymentInstructions
                  text={paymentInstructions.text}
                  reference={paymentInstructions.reference}
                />
              </CardContent>
            </Card>
          )}

          {/* Payment Information */}
          {order.payments && order.payments.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{t.payment}</CardTitle>
              </CardHeader>
              <CardContent>
                {order.payments.map((payment) => (
                  <div key={payment.id} className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t.method}</span>
                      <span className="font-medium">{paymentMethodLabel(dict, payment)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t.amount}</span>
                      <span>
                        <Price value={payment.amount} currencyCode={order.currencyCode} />
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t.status}</span>
                      <Badge variant="secondary" className="text-xs">
                        {paymentStatusLabel(dict, payment, order.state)}
                      </Badge>
                    </div>
                    {payment.transactionId && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t.transactionId}</span>
                        <span className="font-mono text-xs">{payment.transactionId}</span>
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Shipping Method */}
          {order.shippingLines && order.shippingLines.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{t.shippingMethod}</CardTitle>
              </CardHeader>
              <CardContent>
                {order.shippingLines.map((line, idx) => (
                  <div key={idx} className="space-y-1 text-sm wrap-anywhere">
                    <p className="font-medium">{line.shippingMethod.name}</p>
                    {line.shippingMethod.description && (
                      <p className="text-muted-foreground">{line.shippingMethod.description}</p>
                    )}
                    <p className="font-medium">
                      <Price value={line.price} currencyCode={order.currencyCode} />
                    </p>
                  </div>
                ))}
                {order.customFields?.carrierDetails && (
                  <p className="mt-3 whitespace-pre-wrap text-sm wrap-anywhere">
                    <span className="font-medium">{dict.checkout.review.carrier}:</span>{" "}
                    {order.customFields.carrierDetails}
                  </p>
                )}
                {order.tracking && (
                  <OrderTracking tracking={order.tracking} className="mt-4 border-t pt-4" />
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
