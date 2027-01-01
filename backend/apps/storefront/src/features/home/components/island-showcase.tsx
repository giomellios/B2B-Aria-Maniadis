"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

export interface ShowcaseIsland {
  code: string;
  name: string;
  image: string;
  href: string;
  /** The online catalogue (signed-out visitors) opens in a new tab. */
  external: boolean;
  linkLabel: string;
}

/**
 * The hero's island picker: one cap per island, with the island's name on it. It moves on to the
 * next island by itself (the bar under the active chip shows when) until the visitor picks one;
 * it waits while hovered, focused or scrolled away. With reduced motion it never advances and
 * the photos change without zooming (globals.css, "Island showcase").
 */
export function IslandShowcase({
  islands,
  label,
  chipsLabel,
}: {
  islands: ShowcaseIsland[];
  label: string;
  chipsLabel: string;
}) {
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [inView, setInView] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.3,
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const running = !hovered && !focused && inView;
  const island = islands[active];

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={label}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <ShowcaseLink
        island={island}
        className="group relative block aspect-square overflow-hidden rounded-xl bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {islands.map((item, i) => (
          <Image
            key={item.code}
            src={item.image}
            alt=""
            fill
            priority={i === 0}
            sizes="(min-width: 1024px) 40vw, 100vw"
            data-active={i === active ? "" : undefined}
            className="showcase-slide object-contain p-10 md:p-14"
          />
        ))}
        <span className="showcase-stack absolute bottom-5 left-6 text-[clamp(2rem,4vw,3.25rem)] font-bold leading-none tracking-[-0.03em]">
          {islands.map((item, i) => (
            <span
              key={item.code}
              aria-hidden={i !== active}
              data-active={i === active ? "" : undefined}
              className="showcase-slide"
            >
              {item.name}
            </span>
          ))}
        </span>
        <span className="absolute right-6 bottom-6 text-base underline underline-offset-4">
          {island.linkLabel}
        </span>
      </ShowcaseLink>

      <ul aria-label={chipsLabel} className="showcase-chips mt-3 flex gap-2">
        {islands.map((item, i) => (
          <li key={item.code} className="shrink-0">
            <button
              type="button"
              aria-pressed={i === active}
              onClick={() => {
                setActive(i);
                setPicked(true);
              }}
              className={cn(
                "showcase-chip relative flex items-center gap-2 rounded-lg py-1.5 pr-3 pl-1.5 text-base",
                i === active
                  ? "bg-white font-medium text-foreground ring-1 ring-border"
                  : "bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              <span className="relative size-8 overflow-hidden rounded-md bg-white">
                <Image src={item.image} alt="" fill sizes="32px" className="object-contain" />
              </span>
              {item.name}
              {i === active && !picked && (
                <span
                  key={active}
                  aria-hidden
                  className="showcase-progress absolute right-2 bottom-0.5 left-2 h-0.5 rounded-full bg-primary"
                  style={{ animationPlayState: running ? "running" : "paused" }}
                  onAnimationEnd={() => setActive((active + 1) % islands.length)}
                />
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ShowcaseLink({
  island,
  className,
  children,
}: {
  island: ShowcaseIsland;
  className: string;
  children: React.ReactNode;
}) {
  return island.external ? (
    <a href={island.href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  ) : (
    <Link href={island.href} className={className}>
      {children}
    </Link>
  );
}
