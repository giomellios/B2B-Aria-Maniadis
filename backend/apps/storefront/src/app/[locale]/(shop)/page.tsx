import type { Metadata } from "next";
import { Suspense } from "react";
import {
  HomeTop,
  ProductStrip,
  TownMosaic,
  RangeList,
  OrderStepsSection,
  AboutFacts,
  TradeFaq,
  ApplyStrip,
} from "@/features/home/server";
import { SITE_NAME, buildAlternates, buildCanonicalUrl } from "@/lib/utils";
import { getLocale, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getT();
  const title = `${SITE_NAME} — ${t.meta.homeTitle}`;
  return {
    title: { absolute: title },
    description: t.meta.homeDescription,
    alternates: buildAlternates("/", locale),
    openGraph: {
      title,
      description: t.meta.homeDescription,
      type: "website",
      url: buildCanonicalUrl("/", locale),
    },
  };
}

export default async function Home() {
  return (
    <div className="pt-header">
      {/* A screen of space while it loads, so the sections below don't show first and then jump. */}
      <Suspense fallback={<div className="min-h-svh" />}>
        <HomeTop />
      </Suspense>
      <ProductStrip />
      <TownMosaic />
      <RangeList />
      <Suspense>
        <OrderStepsSection />
      </Suspense>
      <AboutFacts />
      <TradeFaq />
      <Suspense>
        <ApplyStrip />
      </Suspense>
    </div>
  );
}
