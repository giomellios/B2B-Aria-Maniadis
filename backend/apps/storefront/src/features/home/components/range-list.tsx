import Image from "next/image";
import { Suspense } from "react";
import { Link } from "@/lib/i18n/navigation";
import { getT } from "@/lib/i18n/server";
import { getActiveCustomer } from "@/features/auth/server";
import { RANGE_TILES } from "@/features/home/data/photos";
import { DIGITAL_CATALOGUE_URL } from "@/lib/config/links";
import { format } from "@/lib/i18n/dictionaries";
import { cataloguePageUrl } from "@/features/home/data/catalogue";
import { pagesLabel } from "@/features/home/components/home-hero";

type RowKey =
  | "caps"
  | "kids"
  | "women"
  | "men"
  | "panama"
  | "original"
  | "straw"
  | "beach"
  | "canvas"
  | "knitted"
  | "leatherBags"
  | "wallets"
  | "backpacks"
  | "stands"
  | "index";

// Printed page ranges from the contents page of the 2026 catalogue (knitted, woven and leather
// ranges checked against the pages themselves).
const GROUPS: { key: "hats" | "bags" | "more"; rows: [RowKey, [number, number]][] }[] = [
  {
    key: "hats",
    rows: [
      ["caps", [3, 89]],
      ["kids", [90, 99]],
      ["women", [100, 145]],
      ["men", [146, 157]],
      ["panama", [158, 164]],
      ["original", [165, 173]],
    ],
  },
  {
    key: "bags",
    rows: [
      ["straw", [174, 183]],
      ["beach", [184, 199]],
      ["canvas", [200, 241]],
      ["knitted", [242, 267]],
      ["leatherBags", [310, 314]],
      ["wallets", [315, 341]],
    ],
  },
  {
    key: "more",
    rows: [
      ["backpacks", [342, 356]],
      ["stands", [357, 366]],
      ["index", [367, 376]],
    ],
  },
];

const tileClass =
  "group flex h-full flex-col overflow-hidden rounded-xl bg-card transition-colors duration-200 hover:bg-accent";

/**
 * One photo per range. Signed-in customers open the store collection; signed-out visitors open the
 * printed catalogue at that range (the store's catalogue is members-only).
 */
async function RangePhotos({ signedIn }: { signedIn: boolean }) {
  const t = await getT();
  const range = t.home.range;

  return (
    <ul
      aria-label={range.photosLabel}
      className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 md:mt-14 md:gap-4"
    >
      {RANGE_TILES.map((tile, i) => {
        const body = (
          <>
            <span className="relative block aspect-square bg-white">
              <Image
                src={tile.image}
                alt=""
                fill
                sizes="(min-width: 640px) 25vw, 50vw"
                className="object-contain p-5 transition-transform duration-500 ease-out group-hover:scale-105"
              />
            </span>
            <span className="flex items-center justify-between gap-3 p-4 text-base">
              {range.rows[tile.key]}
              <span
                aria-hidden
                className="text-muted-foreground transition-[transform,color] duration-200 group-hover:translate-x-1 group-hover:text-gold"
              >
                →
              </span>
            </span>
          </>
        );
        return (
          <li key={tile.key} data-reveal style={{ "--i": i % 4 } as React.CSSProperties}>
            {signedIn ? (
              <Link href={`/collection/${tile.slug}`} className={tileClass}>
                {body}
              </Link>
            ) : (
              <a
                href={cataloguePageUrl(DIGITAL_CATALOGUE_URL, tile.page)}
                target="_blank"
                rel="noopener noreferrer"
                title={format(range.opensAt, { page: tile.page })}
                className={tileClass}
              >
                {body}
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

async function LiveRangePhotos() {
  const customer = await getActiveCustomer();
  return <RangePhotos signedIn={Boolean(customer)} />;
}

/**
 * The whole range: a photo per range, then the catalogue's contents page as three columns of
 * two-ended rows.
 */
export async function RangeList() {
  const t = await getT();
  const range = t.home.range;

  return (
    <section aria-labelledby="range-title" className="frame mt-36 md:mt-52">
      <h2
        id="range-title"
        data-reveal
        className="text-[clamp(2rem,1.3rem+3.2vw,4rem)] font-semibold leading-none tracking-[-0.02em]"
      >
        {range.title}
      </h2>
      <Suspense fallback={<RangePhotos signedIn={false} />}>
        <LiveRangePhotos />
      </Suspense>
      <div className="mt-14 grid gap-x-12 gap-y-10 md:mt-20 md:grid-cols-2 lg:grid-cols-3">
        {GROUPS.map((group, groupIndex) => (
          <div key={group.key} data-reveal style={{ "--i": groupIndex } as React.CSSProperties}>
            <h3 className="text-base text-muted-foreground">{range[group.key]}</h3>
            <ul className="mt-3">
              {group.rows.map(([key, pages]) => {
                return (
                  <li key={key}>
                    <a
                      href={cataloguePageUrl(DIGITAL_CATALOGUE_URL, pages[0])}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={format(range.opensAt, { page: pages[0] })}
                      className="group flex min-h-11 items-center gap-3 py-1.5 md:min-h-10"
                    >
                      <span className="text-base transition-colors group-hover:text-gold">
                        {range.rows[key]}
                      </span>
                      <span className="ml-auto shrink-0 pl-4 text-sm tabular-nums text-muted-foreground">
                        {pagesLabel(t, pages)}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
