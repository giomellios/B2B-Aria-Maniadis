import "server-only";
import Image from "next/image";
import { LineComment } from "@/components/shared/line-comment";
import { OrderGrandTotal, OrderTotalsBreakdown } from "@/components/shared/order-totals";
import { Price } from "@/components/shared/price";
import type { getOrderDetail } from "@/features/account/services/account.service";
import { orderStatusLabel } from "@/features/account/utils/order-status";
import { COMPANY } from "@/lib/config/company";
import { format } from "@/lib/i18n/dictionaries";
import { getLocale, getT } from "@/lib/i18n/server";
import { formatDate } from "@/lib/utils";

type OrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderDetail>>>;

function Address({ title, address }: { title: string; address: OrderDetail["billingAddress"] }) {
  if (!address) return null;
  const cityLine = [
    [address.postalCode, address.city].filter(Boolean).join(" "),
    address.province,
  ].filter(Boolean);
  return (
    <div>
      <h2 className="font-semibold">{title}</h2>
      {[
        address.company,
        address.fullName,
        address.streetLine1,
        address.streetLine2,
        cityLine.join(", "),
        address.country,
        address.phoneNumber,
      ]
        .filter(Boolean)
        .map((line, index) => (
          <p key={index}>{line}</p>
        ))}
    </div>
  );
}

/**
 * The paper version of an order: invisible on screen, and the only thing printed on the order page
 * (the rest of the page is `print:hidden`). A summary, not a tax invoice: ARIA issues the invoice
 * from its accounting system.
 */
export async function OrderPrint({
  order,
  customer,
}: {
  order: OrderDetail;
  customer: { company: string; vatNumber: string };
}) {
  const [locale, dict] = await Promise.all([getLocale(), getT()]);
  const t = dict.account.order;
  const cell = "py-1.5 pr-3 align-top";
  const numberHead = "py-1.5 pl-3 text-right align-top";
  const numberCell = `${numberHead} tabular-nums whitespace-nowrap`;

  return (
    <article className="hidden text-[9pt] leading-snug print:block">
      <header className="flex items-start justify-between gap-8 border-b border-foreground pb-4">
        <div className="flex gap-4">
          {/* eager: a lazy image inside a hidden element would never load */}
          <Image
            src="/logo.png"
            alt=""
            width={169}
            height={210}
            loading="eager"
            className="h-[20mm] w-auto"
          />
          <div>
            <p className="font-semibold">{COMPANY.legalName}</p>
            <p>
              {dict.auth.vatNumber}: {COMPANY.vatNumber}
            </p>
            {dict.contact.addressValue.map((line) => (
              <p key={line}>{line}</p>
            ))}
            <p>{COMPANY.phones.join(" · ")}</p>
            <p>{COMPANY.email}</p>
          </div>
        </div>
        <div className="text-right">
          <h1 className="text-[14pt] font-semibold leading-tight">{t.summary}</h1>
          <p className="mt-1 font-semibold">{t.print.notInvoice}</p>
        </div>
      </header>

      <section className="grid grid-cols-3 gap-6 py-4">
        <div>
          <h2 className="font-semibold">{format(t.title, { code: order.code })}</h2>
          <p>
            {format(t.placedOn, {
              date: formatDate(order.orderPlacedAt ?? order.createdAt, "long", locale),
            })}
          </p>
          <p>
            {t.status}: {orderStatusLabel(dict, order)}
          </p>
          <h2 className="mt-3 font-semibold">{t.print.customer}</h2>
          <p>
            {customer.company ||
              [order.customer?.firstName, order.customer?.lastName].filter(Boolean).join(" ")}
          </p>
          {customer.vatNumber && (
            <p>
              {dict.auth.vatNumber}: {customer.vatNumber}
            </p>
          )}
        </div>
        <Address title={t.shippingAddress} address={order.shippingAddress} />
        <Address title={t.billingAddress} address={order.billingAddress} />
      </section>

      <table className="w-full border-collapse">
        {/* Browsers repeat <thead> at the top of every printed page */}
        <thead>
          <tr className="border-y border-foreground text-left">
            <th className={cell}>{dict.common.sku}</th>
            <th className={cell}>{t.print.product}</th>
            <th className={cell}>{t.print.variant}</th>
            <th className={numberHead}>{dict.common.qty}</th>
            <th className={numberHead}>{t.print.unitPrice}</th>
            <th className={numberHead}>{t.print.lineTotal}</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((line) => (
            <tr key={line.id} className="break-inside-avoid border-b">
              <td className={`${cell} whitespace-nowrap`}>{line.productVariant.sku}</td>
              <td className={cell}>
                {line.productVariant.product.name}
                <LineComment
                  comment={line.customFields?.comment}
                  label={dict.common.comment}
                  className="text-[8pt]"
                />
              </td>
              <td className={cell}>
                {line.productVariant.options.map((option) => option.name).join(", ")}
              </td>
              <td className={numberCell}>{line.quantity}</td>
              <td className={numberCell}>
                <Price value={line.unitPrice} currencyCode={order.currencyCode} />
              </td>
              <td className={numberCell}>
                <Price value={line.linePrice} currencyCode={order.currencyCode} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="ml-auto mt-4 w-[80mm] break-inside-avoid">
        <OrderTotalsBreakdown order={order} shippingFallback="—" className="space-y-1" />
        <div className="mt-2 border-t border-foreground pt-2">
          <OrderGrandTotal order={order} />
        </div>
      </section>
    </article>
  );
}
