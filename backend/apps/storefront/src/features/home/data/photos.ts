// Product photos for the home page, served from /public/home so signed-out visitors see them too
// (the Shop API is members-only). Taken from the store's own product photos; swap a file in
// public/home to change a picture, keeping its name.

/** One cap per island card, by destination facet code. Islands without a photo show the name only. */
export const ISLAND_PHOTOS: Record<string, string> = {
  ellada: "/home/island-ellada.webp",
  kriti: "/home/island-kriti.webp",
  santorini: "/home/island-santorini.webp",
  mykonos: "/home/island-mykonos.webp",
  rodos: "/home/island-rodos.webp",
  kerkyra: "/home/island-kerkyra.webp",
  kos: "/home/island-kos.webp",
};

export type RangeTileKey =
  "caps" | "women" | "panama" | "beach" | "canvas" | "straw" | "wallets" | "stands";

/**
 * One photo per range: signed-in customers go to the store collection (`slug`), everyone else to
 * the first printed page of that range in the online catalogue (`page`).
 */
export const RANGE_TILES: { key: RangeTileKey; image: string; slug: string; page: number }[] = [
  { key: "caps", image: "/home/range-caps.webp", slug: "tzokei-nautika-safari", page: 3 },
  { key: "women", image: "/home/range-women.webp", slug: "gynaikeia-kapela", page: 100 },
  { key: "panama", image: "/home/range-panama.webp", slug: "style-panama", page: 158 },
  { key: "beach", image: "/home/range-beach.webp", slug: "tsantes-thalassis", page: 184 },
  { key: "canvas", image: "/home/range-canvas.webp", slug: "tsantes-kamvas-neseser", page: 200 },
  { key: "straw", image: "/home/range-straw.webp", slug: "psathines-tsantes", page: 174 },
  { key: "wallets", image: "/home/range-wallets.webp", slug: "dermatina-portofolia", page: 315 },
  { key: "stands", image: "/home/range-stands.webp", slug: "stant-provolis", page: 357 },
];

/**
 * The moving strip under the hero: one product photo per entry (public/home/strip-<id>.webp, the
 * product's id on the store) and the collection it links to for signed-in customers.
 */
export const STRIP_PHOTOS: { id: number; slug: string }[] = [
  { id: 7, slug: "tzokei-nautika-safari" },
  { id: 312, slug: "tsantes" },
  { id: 1922, slug: "style-panama" },
  { id: 601, slug: "kentitoi-kamvades" },
  { id: 1473, slug: "gynaikeia-kapela" },
  { id: 314, slug: "tsantes-thalassis" },
  { id: 1861, slug: "andrika-kapela" },
  { id: 730, slug: "psathines-tsantes" },
  { id: 1467, slug: "paidika" },
  { id: 607, slug: "kentitoi-kamvades" },
  { id: 1979, slug: "original-panama-rafia" },
  { id: 807, slug: "tsantes-kamvas-neseser" },
  { id: 15, slug: "kapela" },
  { id: 393, slug: "yfantes-tsantes" },
  { id: 355, slug: "tsantes-thalassis" },
];
