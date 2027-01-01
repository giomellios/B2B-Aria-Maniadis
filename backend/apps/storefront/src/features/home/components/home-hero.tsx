import { Suspense } from "react";
import { Button } from "@/design-system";
import { Link } from "@/lib/i18n/navigation";
import { getLocale, getT } from "@/lib/i18n/server";
import { ISLAND_PHOTOS } from "@/features/home/data/photos";
import { IslandShowcase, type ShowcaseIsland } from "@/features/home/components/island-showcase";
import { CountUp } from "@/components/shared/count-up";
import { DIGITAL_CATALOGUE_URL } from "@/lib/config/links";
import { format } from "@/lib/i18n/dictionaries";
import { IslandSheet, type SheetRun } from "@/features/home/components/island-sheet";
import { ISLAND_RUNS, cataloguePageUrl, type CatalogueRun } from "@/features/home/data/catalogue";
import { getDestinations, type Destination } from "@/features/home/services/home.service";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { getAuthToken } from "@/lib/api/auth-token";
import { cn } from "@/lib/utils";

export const PHONE = "(2810) 319618";
export const PHONE_HREF = "tel:+302810319618";
export const EMAIL = "maniadibags@gmail.com";

export function pagesLabel(t: Dictionary, [from, to]: [number, number]) {
  return from === to ? format(t.home.hero.page, { from }) : format(t.home.hero.pages, { from, to });
}

/** An island's card: its products on the store, or its printed page when there are none to show. */
function toSheetRun(
  run: CatalogueRun,
  locale: Locale,
  t: Dictionary,
  destination: Destination | undefined
): SheetRun {
  const name = run.name[locale];
  return {
    code: run.code,
    name,
    pages: pagesLabel(t, run.pages),
    count: destination ? t.home.hero.designs(destination.count) : undefined,
    href: destination
      ? `/search?facets=${encodeURIComponent(destination.filter)}`
      : cataloguePageUrl(DIGITAL_CATALOGUE_URL, run.pages[0]),
    external: !destination,
    linkLabel: format(destination ? t.home.hero.seeAll : t.home.hero.inCatalogue, { name }),
    image: ISLAND_PHOTOS[run.code],
  };
}

/** The island cards with each island's product count, for signed-in customers only. */
async function LiveIslandSheet() {
  const locale = await getLocale();
  const [t, destinations] = await Promise.all([
    getT(),
    getDestinations(locale, await getAuthToken()),
  ]);
  const runs = ISLAND_RUNS.map((run) => toSheetRun(run, locale, t, destinations[run.code]));
  return <IslandSheet runs={runs} label={t.home.hero.sheetLabel} withCounts />;
}

/**
 * "Caps by island": heading and island cards. Visitors get the printed catalogue pages (`static`);
 * for signed-in customers the product counts and store links stream in (`live`), and `loading` is
 * the same cards before that, with room kept for the counts.
 */
export async function IslandCards({
  products,
  className,
}: {
  products: "static" | "loading" | "live";
  className?: string;
}) {
  const [locale, t] = await Promise.all([getLocale(), getT()]);
  const hero = t.home.hero;
  const sheet = (
    <IslandSheet
      runs={ISLAND_RUNS.map((run) => toSheetRun(run, locale, t, undefined))}
      label={hero.sheetLabel}
      withCounts={products !== "static"}
    />
  );

  return (
    <>
      <div
        className={cn("flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2", className)}
      >
        <h2 className="text-2xl font-semibold tracking-[-0.01em]">{hero.islandsTitle}</h2>
        <p className="text-base text-muted-foreground">{hero.pickIsland}</p>
      </div>
      <div className="mt-6">
        {products === "live" ? (
          <Suspense fallback={sheet}>
            <LiveIslandSheet />
          </Suspense>
        ) : (
          sheet
        )}
      </div>
    </>
  );
}

/** The islands with a photo, for the hero's picker: each opens its first catalogue page online. */
function showcaseIslands(locale: Locale, t: Dictionary) {
  return ISLAND_RUNS.flatMap((run): ShowcaseIsland[] => {
    const image = ISLAND_PHOTOS[run.code];
    if (!image) return [];
    return [
      {
        code: run.code,
        name: run.name[locale],
        image,
        href: cataloguePageUrl(DIGITAL_CATALOGUE_URL, run.pages[0]),
        external: true,
        linkLabel: t.home.hero.showcaseLink,
      },
    ];
  });
}

/**
 * First screen for visitors who are not signed in (customers get AccountHome): the title, who it is
 * for, the way in (apply / sign in) and ARIA in three numbers, beside the island picker; then the
 * island cards.
 */
export async function HomeHero() {
  const [locale, t] = await Promise.all([getLocale(), getT()]);
  const hero = t.home.hero;
  const islands = showcaseIslands(locale, t);

  return (
    <section aria-labelledby="home-title" className="frame pt-8 md:pt-14">
      <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-7">
          <h1
            id="home-title"
            data-reveal-load
            className="max-w-[14ch] text-[clamp(2.5rem,6vw,6.5rem)] font-bold leading-[0.92] tracking-[-0.03em]"
          >
            {hero.title}
          </h1>
          <p
            data-reveal-load
            style={{ "--i": 1 } as React.CSSProperties}
            className="mt-6 max-w-[34ch] text-xl leading-[1.3] md:mt-8 md:text-2xl"
          >
            {hero.lead}
          </p>
          <div
            data-reveal-load
            style={{ "--i": 2 } as React.CSSProperties}
            className="mt-8 flex flex-wrap gap-3"
          >
            <Button variant="gold" size="lg" asChild>
              <Link href="/register">{hero.apply}</Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="/sign-in">{hero.signIn}</Link>
            </Button>
          </div>
          <dl
            aria-label={hero.statsLabel}
            data-reveal-load
            style={{ "--i": 3 } as React.CSSProperties}
            className="mt-12 grid max-w-xl grid-cols-3 gap-4 md:mt-16"
          >
            {hero.stats.map((stat, i) => (
              <div key={stat.label} className="flex flex-col-reverse justify-end gap-1">
                <dt className="text-base leading-snug text-muted-foreground">{stat.label}</dt>
                <dd className="text-[clamp(2rem,3.5vw,3rem)] font-bold leading-none tracking-[-0.03em]">
                  <CountUp value={stat.value} suffix={stat.suffix} locale={locale} delay={i * 80} />
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div
          data-reveal-load
          style={{ "--i": 2 } as React.CSSProperties}
          className="min-w-0 lg:col-span-5"
        >
          <IslandShowcase
            islands={islands}
            label={hero.showcaseLabel}
            chipsLabel={hero.showcaseChips}
          />
        </div>
      </div>

      <IslandCards products="static" className="mt-16 md:mt-24" />
    </section>
  );
}
