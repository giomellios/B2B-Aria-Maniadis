"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/design-system";
import { Spinner } from "@/design-system/icons";
import { keepReorderReport, orderAgain, problemText } from "@/features/cart";
import { useLocaleRouter } from "@/lib/i18n/navigation";
import { useT } from "@/lib/i18n/provider";

/** Lines named in the "nothing was added" message. */
const NAMED_LINES = 5;

/**
 * Adds every line of a past order to the cart again and opens the cart, which names the lines that
 * were reduced or left out. If nothing could be added, the customer stays here and reads why.
 */
export function ReorderButton({
  orderCode,
  variant = "secondary",
  className,
}: {
  orderCode: string;
  variant?: "default" | "secondary";
  className?: string;
}) {
  const t = useT().account.orders;
  const router = useLocaleRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      variant={variant}
      size="sm"
      className={className}
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          const report = await orderAgain(orderCode).catch(() => null);
          if (!report) {
            toast.error(t.againError);
            return;
          }
          if (!report.added) {
            const more = report.problems.length - NAMED_LINES;
            toast.error(t.againNone, {
              duration: Infinity,
              closeButton: true,
              description: (
                <ul className="space-y-1 wrap-anywhere">
                  {report.problems.slice(0, NAMED_LINES).map((problem) => (
                    <li key={problem.lineId}>{problemText(problem)}</li>
                  ))}
                  {more > 0 && <li>{t.againMore(more)}</li>}
                </ul>
              ),
            });
            return;
          }
          keepReorderReport(report.problems.length ? report : null);
          if (!report.problems.length) toast.success(t.againDone(report.added));
          router.push("/cart");
        })
      }
    >
      {isPending && <Spinner className="size-4 animate-spin" />}
      {isPending ? t.againAdding : t.again}
    </Button>
  );
}
