import type { Metadata } from "next";
import { Suspense } from "react";
import "./[locale]/globals.css";
import NotFound from "./[locale]/not-found";
import { SiteDocument } from "@/components/layout/site-document";
import { getLocale, getT } from "@/lib/i18n/server";
import { SITE_NAME } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: `${(await getT()).notFound.title} | ${SITE_NAME}` };
}

/**
 * Any address that matches no page, with status 404. (A catch-all page that calls notFound() is
 * prerendered without its header and footer data here, and the browser then fails with "Connection
 * closed".) The language comes from the proxy, because there is no [locale] param on this route.
 */
export default function GlobalNotFound() {
  return (
    <Suspense>
      <NotFoundDocument />
    </Suspense>
  );
}

async function NotFoundDocument() {
  return (
    <SiteDocument locale={await getLocale()}>
      <NotFound />
    </SiteDocument>
  );
}
