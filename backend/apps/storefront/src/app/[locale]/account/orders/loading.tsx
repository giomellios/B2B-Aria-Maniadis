import { getT } from "@/lib/i18n/server";
import { Skeleton } from "@/design-system";

/** Same shape as the orders page: cards on narrow screens, table rows where its columns fit. */
export default async function OrdersLoading() {
  const t = (await getT()).account.orders;
  return (
    <div>
      <h1 className="display mb-6 text-2xl">{t.title}</h1>

      <div aria-hidden className="@container">
        <Skeleton className="h-10 w-full @max-4xl:hidden" />
        <div className="space-y-3 @4xl:space-y-0">
          {Array.from({ length: 5 }, (_, i) => (
            <div
              key={i}
              className="flex h-[10.75rem] flex-col justify-between rounded-xl bg-card p-4 @min-[25rem]:h-[7.5rem] @4xl:h-14 @4xl:flex-row @4xl:items-center @4xl:rounded-none @4xl:border-b @4xl:bg-transparent @4xl:px-2 @4xl:py-0"
            >
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-9 w-full @4xl:w-36" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
