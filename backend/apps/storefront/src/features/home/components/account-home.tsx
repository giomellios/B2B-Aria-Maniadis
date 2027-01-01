import { Suspense } from "react";
import { Button, Skeleton } from "@/design-system";
import { Price } from "@/components/shared/price";
import { OrderStatusBadge, ReorderButton } from "@/features/account";
import { getLastOrder } from "@/features/account/server";
import { QuickOrder } from "@/features/cart";
import { ProductCarousel } from "@/features/catalog";
import { getNewestProducts } from "@/features/catalog/server";
import { IslandCards } from "@/features/home/components/home-hero";
import { getAuthToken } from "@/lib/api/auth-token";
import { Link } from "@/lib/i18n/navigation";
import { getLocale, getT } from "@/lib/i18n/server";
import { isConnectionError } from "@/lib/queries/cached";
import { formatDate } from "@/lib/utils";

const NEW_PRODUCTS = 8;
/** Smaller on phones, so both header buttons fit on one line in Greek too. */
const PHONE_BUTTON = "max-sm:h-10 max-sm:px-3 max-sm:text-sm";

/**
 * First screen for signed-in customers, who come to order: their last order, quick order by
 * catalogue code, the newest products and the island cards. The parts that need Vendure stream in
 * behind skeletons of the same size. `loading` is the whole block before the session is confirmed:
 * the same layout with skeletons only and no customer data.
 */
export async function AccountHome({ loading = false }: { loading?: boolean }) {
  const t = await getT();
  const account = t.home.account;

  return (
    <>
      <section aria-labelledby="home-title" className="frame pt-8 md:pt-14">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-5">
          <h1
            id="home-title"
            className="text-[clamp(2rem,1.3rem+3.2vw,4rem)] font-bold leading-none tracking-[-0.03em]"
          >
            {account.title}
          </h1>
          <div className="flex flex-wrap gap-2 sm:gap-3">
            <Button variant="gold" size="lg" className={PHONE_BUTTON} asChild>
              <Link href="/search">{t.home.hero.browse}</Link>
            </Button>
            <Button variant="outline" size="lg" className={PHONE_BUTTON} asChild>
              <Link href="/account/orders">{t.home.hero.myOrders}</Link>
            </Button>
          </div>
        </div>

        <div className="mt-8 grid gap-3 md:mt-10 md:gap-4 lg:grid-cols-12">
          <section
            aria-labelledby="last-order-title"
            className="flex min-h-72 flex-col rounded-xl bg-card p-5 md:min-h-60 md:p-6 lg:col-span-7"
          >
            <h2 id="last-order-title" className="text-xl font-semibold tracking-[-0.01em]">
              {account.lastOrder}
            </h2>
            {loading ? (
              <LastOrderSkeleton />
            ) : (
              <Suspense fallback={<LastOrderSkeleton />}>
                <LastOrder />
              </Suspense>
            )}
          </section>
          <section
            aria-labelledby="quick-order-title"
            className="flex flex-col rounded-xl bg-card p-5 md:p-6 lg:col-span-5"
          >
            <h2 id="quick-order-title" className="mb-5 text-xl font-semibold tracking-[-0.01em]">
              {t.cart.quick.title}
            </h2>
            {/* Not usable while loading: a typed code would be lost when the real form arrives. */}
            <div inert={loading}>
              <QuickOrder />
            </div>
          </section>
        </div>
      </section>

      {loading ? (
        <NewProductsSkeleton title={account.newProducts} />
      ) : (
        <Suspense fallback={<NewProductsSkeleton title={account.newProducts} />}>
          <NewProducts title={account.newProducts} />
        </Suspense>
      )}

      <section aria-label={t.home.hero.islandsTitle} className="frame">
        <IslandCards products={loading ? "loading" : "live"} />
      </section>
    </>
  );
}

async function LastOrder() {
  const [locale, t] = await Promise.all([getLocale(), getT()]);
  const account = t.home.account;

  let order: Awaited<ReturnType<typeof getLastOrder>>;
  try {
    order = await getLastOrder();
  } catch (error) {
    if (!isConnectionError(error)) throw error;
    // Not the same as "no orders": don't tell a returning customer they have none.
    return <p className="mt-4 max-w-[44ch] text-base">{account.ordersUnavailable}</p>;
  }

  if (!order) {
    return (
      <>
        <p className="mt-4 max-w-[44ch] text-base">{account.noOrders}</p>
        <div className="mt-auto pt-6">
          <Button size="sm" asChild>
            <Link href="/search">{t.home.hero.browse}</Link>
          </Button>
        </div>
      </>
    );
  }

  const href = `/account/orders/${order.code}`;
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Link
          href={href}
          className="text-base font-medium tabular-nums hover:underline hover:decoration-gold hover:decoration-2 hover:underline-offset-4"
        >
          {order.code}
        </Link>
        <OrderStatusBadge state={order.state} />
      </div>
      <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-3 sm:gap-x-12">
        <div>
          <dt className="text-sm text-muted-foreground">{t.account.orders.date}</dt>
          <dd className="text-base tabular-nums">
            {order.orderPlacedAt && formatDate(order.orderPlacedAt, "short", locale)}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{t.account.orders.items}</dt>
          <dd className="text-base tabular-nums">{t.account.orders.pieces(order.totalQuantity)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{t.account.orders.total}</dt>
          <dd className="text-base font-semibold tabular-nums">
            <Price value={order.totalWithTax} currencyCode={order.currencyCode} />
          </dd>
        </div>
      </dl>
      <div className="mt-auto flex flex-wrap gap-2 pt-6">
        <ReorderButton
          variant="default"
          lines={order.lines.map((line) => ({
            variantId: line.productVariant.id,
            quantity: line.quantity,
            comment: line.customFields?.comment,
          }))}
        />
        <Button variant="outline" size="sm" className="bg-background" asChild>
          <Link href={href}>{account.viewOrder}</Link>
        </Button>
      </div>
    </>
  );
}

function LastOrderSkeleton() {
  return (
    <div aria-hidden className="mt-4 flex flex-1 flex-col">
      <Skeleton className="h-6 w-56 max-w-full" />
      <Skeleton className="mt-4 h-11 w-full" />
      <Skeleton className="mt-auto h-9 w-52" />
    </div>
  );
}

async function NewProducts({ title }: { title: string }) {
  const products = await getNewestProducts(NEW_PRODUCTS, await getLocale(), await getAuthToken());
  if (products.length === 0) return <div className="h-20 md:h-28" />;
  return <ProductCarousel title={title} products={products} />;
}

/** Same spacing and card shape as ProductCarousel. */
function NewProductsSkeleton({ title }: { title: string }) {
  return (
    <div className="py-20 md:py-28">
      <div className="frame overflow-hidden">
        <div className="mb-10 flex min-h-10 items-end">
          <h2 className="display text-2xl">{title}</h2>
        </div>
        <div aria-hidden className="-ml-4 flex md:-ml-6">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="shrink-0 basis-1/2 pl-4 md:pl-6 lg:basis-1/3 xl:basis-1/4">
              <Skeleton className="aspect-square rounded-lg" />
              <Skeleton className="mt-4 h-5 w-1/3" />
              <Skeleton className="mt-1.5 h-11 w-3/4" />
              <Skeleton className="mt-2.5 h-6 w-1/4" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
