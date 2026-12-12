"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * A number that counts up once, the first time it scrolls into view. The server renders the final
 * value (so it is right without JS and for screen readers), the browser resets it to 0 before the
 * first paint and counts up from there. The final value sits invisibly underneath, so the width
 * never changes while counting. With reduced motion it just shows the final value.
 */
export function CountUp({
  value,
  locale,
  suffix = "",
  delay = 0,
  duration = 1400,
}: {
  value: number;
  locale: string;
  suffix?: string;
  /** ms, to stagger several numbers */
  delay?: number;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const format = (n: number) => new Intl.NumberFormat(locale).format(n) + suffix;
  const finalText = format(value);

  const reduceMotion = () =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useLayoutEffect(() => {
    if (ref.current && !reduceMotion()) ref.current.textContent = format(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, before the first paint
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduceMotion()) return;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        // ease-out quint, the same curve as --ease-out-quint
        const eased = 1 - Math.pow(1 - t, 5);
        el.textContent = format(Math.round(value * eased));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        timer = setTimeout(run, delay);
      },
      { threshold: 0.6 }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per mount
  }, []);

  return (
    <span className="inline-grid tabular-nums">
      <span aria-hidden className="invisible [grid-area:1/1]">
        {finalText}
      </span>
      <span ref={ref} className="[grid-area:1/1]">
        {finalText}
      </span>
    </span>
  );
}
