"use client";

import { useEffect, useReducer } from "react";

/**
 * Makes sure that the page shows what a server action refreshed.
 *
 * The React version inside Next.js before 16.3 can forget a transition whose data arrives while it
 * renders (facebook/react#36134): the new page is there, but is only shown at the next state change,
 * and `isPending` stays true until then. So while the action is pending, and shortly after, this
 * makes small state changes. Remove it once Next.js is upgraded.
 */
export function useUnstickRefresh(isPending: boolean) {
  const [, tick] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    if (!isPending) return;
    const interval = setInterval(tick, 250);
    return () => {
      setTimeout(() => clearInterval(interval), 1000);
    };
  }, [isPending]);
}
