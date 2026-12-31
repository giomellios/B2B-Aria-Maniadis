import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountNav, AccountNavList } from "@/features/account";
import { noIndexRobots } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = {
  robots: noIndexRobots(),
};

export default async function AccountLayout({ children }: LayoutProps<"/[locale]/account">) {
  const t = await getT();
  return (
    <div className="frame mt-header pt-8 pb-20 print:m-0 print:max-w-none print:p-0">
      <p className="mb-6 text-base print:hidden text-muted-foreground">{t.account.eyebrow}</p>
      <div className="flex flex-col gap-8 md:flex-row md:gap-12 print:block">
        <aside className="md:w-56 md:shrink-0 print:hidden">
          <Suspense fallback={<AccountNavList pathname={null} />}>
            <AccountNav />
          </Suspense>
        </aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
