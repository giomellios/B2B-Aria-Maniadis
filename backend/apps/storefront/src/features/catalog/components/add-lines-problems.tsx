"use client";

import { AlertCircle } from "@/design-system/icons";
import type { AddLinesResult } from "@/features/catalog/hooks/use-add-lines";
import { useT } from "@/lib/i18n/provider";

/** What happened to the lines that were not (fully) added, and what did reach the cart. */
export function AddLinesProblems({ result }: { result: AddLinesResult | null }) {
  const t = useT().product;
  // Always rendered, so that screen readers announce the message when it appears.
  return (
    <div role="alert">
      {result && (
        <div className="flex gap-3 rounded-xl bg-card p-4 text-sm">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
          <div className="space-y-1">
            <ul className="space-y-1">
              {result.problems.map(({ variantId, label, message }) => (
                <li key={variantId}>
                  {label && <span className="font-semibold">{label}: </span>}
                  {message}
                </li>
              ))}
            </ul>
            {result.someInFull && (
              <p className="text-muted-foreground">{t.addedInTotal(result.added)}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
