import { getActiveCustomer } from "@/features/auth/server";
import { AccountHome } from "@/features/home/components/account-home";
import { HomeHero } from "@/features/home/components/home-hero";

/** Top of the home page: the ordering block for signed-in customers, the hero for everyone else. */
export async function HomeTop() {
  const customer = await getActiveCustomer();
  return customer ? <AccountHome /> : <HomeHero />;
}
