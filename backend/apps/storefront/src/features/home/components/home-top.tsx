import { Suspense } from "react";
import { getActiveCustomer } from "@/features/auth/server";
import { AccountHome } from "@/features/home/components/account-home";
import { HomeHero } from "@/features/home/components/home-hero";
import { getAuthToken } from "@/lib/api/auth-token";

/**
 * Top of the home page: the ordering block for signed-in customers, the hero for everyone else.
 * The session cookie tells which one to expect before Vendure has answered, so the right layout
 * shows straight away and the sections below it stay where they are.
 */
export async function HomeTop() {
  if (!(await getAuthToken())) return <HomeHero />;
  return (
    <Suspense fallback={<AccountHome loading />}>
      <CustomerTop />
    </Suspense>
  );
}

async function CustomerTop() {
  const customer = await getActiveCustomer();
  // No customer: the session has expired.
  return customer ? <AccountHome /> : <HomeHero />;
}
