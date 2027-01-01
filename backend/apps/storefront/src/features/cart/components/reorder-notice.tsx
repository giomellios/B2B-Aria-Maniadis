"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/design-system";
import { AlertCircle, X } from "@/design-system/icons";
import {
  keepReorderReport,
  readReorderReport,
  subscribeToReorderReport,
  type ReorderReport,
} from "@/features/cart/utils/reorder-report";
import { useT } from "@/lib/i18n/provider";

const SHOWN = 5;

/** Above the cart after "Order again": the lines that were reduced or left out, until closed. */
export function ReorderNotice({ cartCode }: { cartCode: string }) {
  const t = useT();
  const stored = useSyncExternalStore(subscribeToReorderReport, readReorderReport, () => null);
  const [expanded, setExpanded] = useState(false);

  const report: ReorderReport | null = stored ? JSON.parse(stored) : null;
  if (!report || report.cartCode !== cartCode) return null;

  const shown = expanded ? report.problems : report.problems.slice(0, SHOWN);
  const more = report.problems.length - shown.length;

  return (
    <div role="status" className="mb-8 flex gap-3 rounded-xl bg-card p-4 text-sm">
      <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
      <div className="min-w-0 flex-1 space-y-2 wrap-anywhere">
        <p className="text-base font-semibold">
          {t.account.orders.againSome(report.added, report.asked)}
        </p>
        <ul className="space-y-1">
          {shown.map(({ lineId, label, message }) => (
            <li key={lineId}>
              <span className="font-semibold">{label}: </span>
              {message}
            </li>
          ))}
        </ul>
        {more > 0 && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="min-h-10 font-medium underline decoration-gold decoration-2 underline-offset-4"
          >
            {t.account.orders.againMore(more)}
          </button>
        )}
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="-mr-2 -mt-2"
        aria-label={t.a11y.close}
        onClick={() => keepReorderReport(null)}
      >
        <X className="size-5" />
      </Button>
    </div>
  );
}
