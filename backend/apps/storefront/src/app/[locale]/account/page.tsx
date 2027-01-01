import { redirect } from "next/navigation";
import { localizePath } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/server";

/** /account has no page of its own: it opens the orders. */
export default async function AccountPage() {
  redirect(localizePath("/account/orders", await getLocale()));
}
