import type { Metadata } from "next";
import { connection } from "next/server";
import { getLocale, getT } from "@/lib/i18n/server";
import { localizePath } from "@/lib/i18n/config";
import { requireActiveCustomer } from "@/features/auth/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t.account.orders.title };
}
import { getCustomerOrders } from "@/features/account/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  Button,
} from "@/design-system";
import { Price } from "@/components/shared/price";
import { OrderStatusBadge, OrderTrackingLink, ReorderButton } from "@/features/account";
import { formatDate } from "@/lib/utils";
import { Link } from "@/lib/i18n/navigation";

const ITEMS_PER_PAGE = 10;

/** Cells of an order row: table cells from @4xl, a card with two columns on narrower screens. */
const orderRow = {
  row: "@4xl:h-14 @max-4xl:grid @max-4xl:grid-cols-[minmax(0,1fr)_auto] @max-4xl:items-center @max-4xl:gap-x-3 @max-4xl:gap-y-1 @max-4xl:rounded-xl @max-4xl:border-0 @max-4xl:bg-card @max-4xl:p-4 @max-4xl:hover:bg-card",
  code: "@max-4xl:p-0 @max-4xl:text-base",
  date: "tabular-nums @max-4xl:col-start-1 @max-4xl:row-start-2 @max-4xl:p-0 @max-4xl:text-muted-foreground",
  status:
    "@max-4xl:col-start-1 @max-4xl:row-start-3 @max-4xl:mt-3 @max-4xl:p-0 @max-[25rem]:col-span-2",
  items:
    "text-right tabular-nums @max-4xl:col-start-2 @max-4xl:row-start-2 @max-4xl:p-0 @max-4xl:text-muted-foreground",
  total:
    "text-right font-semibold tabular-nums @max-4xl:col-start-2 @max-4xl:row-start-1 @max-4xl:p-0 @max-4xl:text-base",
  // Under the status where both don't fit side by side ("Πληρωμή κατά την παράδοση" is long)
  action:
    "text-right @max-4xl:col-start-2 @max-4xl:row-start-3 @max-4xl:mt-3 @max-4xl:p-0 @max-[25rem]:col-span-2 @max-[25rem]:col-start-1 @max-[25rem]:row-start-4",
};

export default async function OrdersPage(props: PageProps<"/[locale]/account/orders">) {
  await connection();
  const searchParams = await props.searchParams;
  const pageParam = searchParams.page;
  const currentPage = parseInt(Array.isArray(pageParam) ? pageParam[0] : pageParam || "1", 10);
  const skip = (currentPage - 1) * ITEMS_PER_PAGE;
  const returnTo = currentPage > 1 ? `/account/orders?page=${currentPage}` : "/account/orders";
  await requireActiveCustomer(returnTo);

  const [activeCustomer, locale, dict] = await Promise.all([
    getCustomerOrders({ take: ITEMS_PER_PAGE, skip }),
    getLocale(),
    getT(),
  ]);
  const t = dict.account.orders;
  const pageHref = (page: number) => localizePath(`/account/orders?page=${page}`, locale);

  const orders = activeCustomer?.orders.items ?? [];
  const totalItems = activeCustomer?.orders.totalItems ?? 0;
  const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="display text-2xl">{t.title}</h1>
        {totalItems > 0 && (
          <p className="text-sm text-muted-foreground tabular-nums">{t.orderCount(totalItems)}</p>
        )}
      </div>

      {orders.length === 0 ? (
        <div className="rounded-xl bg-card px-5 py-8">
          <p className="text-base">{t.empty}</p>
          <Button className="mt-5" asChild>
            <Link href="/search">{dict.cart.browse}</Link>
          </Button>
        </div>
      ) : (
        <>
          {/* One set of rows for every width: a table where its columns fit, cards below that. */}
          <div className="@container">
            <Table className="@max-4xl:block">
              <TableHeader className="@max-4xl:hidden">
                <TableRow className="border-b-0 hover:bg-transparent">
                  <TableHead className="text-sm font-normal text-muted-foreground">
                    {t.orderNumber}
                  </TableHead>
                  <TableHead className="text-sm font-normal text-muted-foreground">
                    {t.date}
                  </TableHead>
                  <TableHead className="text-sm font-normal text-muted-foreground">
                    {t.status}
                  </TableHead>
                  <TableHead className="text-right text-sm font-normal text-muted-foreground">
                    {t.items}
                  </TableHead>
                  <TableHead className="text-right text-sm font-normal text-muted-foreground">
                    {t.total}
                  </TableHead>
                  <TableHead className="w-0">
                    <span className="sr-only">{t.again}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="@max-4xl:block @max-4xl:space-y-3">
                {orders.map((order) => {
                  const pieces = order.lines.reduce((sum, line) => sum + line.quantity, 0);
                  return (
                    <TableRow key={order.id} className={orderRow.row}>
                      <TableCell className={orderRow.code}>
                        <Link
                          href={`/account/orders/${order.code}`}
                          className="font-medium tabular-nums hover:underline hover:decoration-gold hover:decoration-2 hover:underline-offset-4"
                        >
                          {order.code}
                        </Link>
                      </TableCell>
                      <TableCell className={orderRow.date}>
                        {formatDate(order.orderPlacedAt ?? order.createdAt, "short", locale)}
                      </TableCell>
                      <TableCell className={orderRow.status}>
                        <OrderStatusBadge order={order} />
                        {order.tracking && (
                          <div>
                            <OrderTrackingLink tracking={order.tracking} />
                          </div>
                        )}
                      </TableCell>
                      <TableCell className={orderRow.items}>
                        {t.pieces(pieces)}
                        <span className="text-sm text-muted-foreground @max-4xl:before:content-['_·_'] @4xl:block">
                          {t.lines(order.lines.length)}
                        </span>
                      </TableCell>
                      <TableCell className={orderRow.total}>
                        <Price value={order.totalWithTax} currencyCode={order.currencyCode} />
                      </TableCell>
                      <TableCell className={orderRow.action}>
                        <ReorderButton
                          orderCode={order.code}
                          className="@max-4xl:h-10 @max-4xl:bg-background @max-[25rem]:w-full"
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="mt-6">
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      href={currentPage > 1 ? pageHref(currentPage - 1) : "#"}
                      label={dict.a11y.previous}
                      ariaLabel={dict.a11y.previousPage}
                      className={currentPage === 1 ? "pointer-events-none opacity-50" : ""}
                    />
                  </PaginationItem>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                    if (
                      page === 1 ||
                      page === totalPages ||
                      (page >= currentPage - 1 && page <= currentPage + 1)
                    ) {
                      return (
                        <PaginationItem key={page}>
                          <PaginationLink href={pageHref(page)} isActive={page === currentPage}>
                            {page}
                          </PaginationLink>
                        </PaginationItem>
                      );
                    } else if (page === currentPage - 2 || page === currentPage + 2) {
                      return (
                        <PaginationItem key={page}>
                          <PaginationEllipsis label={dict.a11y.morePages} />
                        </PaginationItem>
                      );
                    }
                    return null;
                  })}

                  <PaginationItem>
                    <PaginationNext
                      href={currentPage < totalPages ? pageHref(currentPage + 1) : "#"}
                      label={dict.a11y.next}
                      ariaLabel={dict.a11y.nextPage}
                      className={currentPage === totalPages ? "pointer-events-none opacity-50" : ""}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </>
      )}
    </div>
  );
}
