import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";

export interface SheetRun {
  code: string;
  name: string;
  pages: string;
  /** e.g. "31 designs online"; absent when the store has no products for it yet. */
  count?: string;
  href: string;
  /** The online catalogue opens in a new tab. */
  external: boolean;
  linkLabel: string;
  /** A cap from this island's range (public/home); absent when there is none yet. */
  image?: string;
}

/**
 * The islands of the 2026 catalogue as one card each: a cap from its range, its name, its
 * catalogue pages and how many of its designs are on the store. Each card opens that island.
 * `withCounts` keeps the count's line on every card, so cards don't grow when the counts arrive.
 */
export function IslandSheet({
  runs,
  label,
  withCounts = false,
}: {
  runs: SheetRun[];
  label: string;
  withCounts?: boolean;
}) {
  return (
    <ul aria-label={label} className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      {runs.map((run, i) => (
        <li key={run.code} data-reveal style={{ "--i": i % 4 } as React.CSSProperties}>
          <SheetLink
            href={run.href}
            external={run.external}
            label={run.linkLabel}
            className="group flex h-full flex-col overflow-hidden rounded-xl bg-card transition-colors duration-200 hover:bg-accent"
          >
            <span className="relative block aspect-[4/3] bg-white">
              {run.image ? (
                <Image
                  src={run.image}
                  alt=""
                  fill
                  sizes="(min-width: 768px) 25vw, 50vw"
                  className="object-contain p-4 transition-transform duration-500 ease-out group-hover:scale-105"
                />
              ) : (
                <span
                  aria-hidden
                  className="absolute inset-0 grid place-items-center text-5xl font-semibold tracking-[-0.03em] text-muted-foreground/30"
                >
                  {run.name}
                </span>
              )}
            </span>
            <span className="flex flex-1 flex-col justify-between gap-3 p-4 md:p-5">
              <span className="flex items-start justify-between gap-3">
                <span className="text-xl font-semibold tracking-[-0.01em] md:text-2xl">
                  {run.name}
                </span>
                <span
                  aria-hidden
                  className="text-xl text-muted-foreground transition-[transform,color] duration-200 group-hover:translate-x-1 group-hover:text-gold"
                >
                  →
                </span>
              </span>
              <span className="text-sm tabular-nums text-muted-foreground">
                {run.pages}
                {withCounts && (
                  <>
                    <br />
                    {run.count ?? "\u00a0"}
                  </>
                )}
              </span>
            </span>
          </SheetLink>
        </li>
      ))}
    </ul>
  );
}

function SheetLink({
  href,
  external,
  label,
  className,
  children,
}: {
  href: string;
  external: boolean;
  label: string;
  className: string;
  children: React.ReactNode;
}) {
  return external ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className={className}
    >
      {children}
    </a>
  ) : (
    <Link href={href} aria-label={label} className={className}>
      {children}
    </Link>
  );
}
