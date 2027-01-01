"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { addToCart } from "@/features/cart";
import { useT } from "@/lib/i18n/provider";

export interface LineToAdd {
  variantId: string;
  quantity: number;
  comment?: string;
  /** What the customer calls this line, shown before its message ("Black, Embroidery"). */
  label?: string;
}

export interface AddLinesResult {
  /** Pieces that are now in the cart, also from lines that were only partly in stock. */
  added: number;
  /** Some lines were added in full (so the total is worth saying next to the problems). */
  someInFull: boolean;
  problems: { variantId: string; label?: string; message: string }[];
  /** Variants of which nothing was added: the only ones worth trying again. */
  failedIds: string[];
}

/**
 * Adds lines to the cart and keeps what went wrong, for <AddLinesProblems> to show next to the
 * quantities. If the form is gone by then (window closed while adding), a toast says it instead.
 */
export function useAddLines() {
  const t = useT().product;
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<AddLinesResult | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const addLines = (lines: LineToAdd[], onDone: (result: AddLinesResult) => void) =>
    startTransition(async () => {
      setResult(null);
      const next: AddLinesResult = {
        added: 0,
        someInFull: false,
        problems: [],
        failedIds: [],
      };
      // One at a time, so every line lands on the same order (the first call may open it).
      for (const { variantId, quantity, comment, label } of lines) {
        const answer = await addToCart(variantId, quantity, comment).catch(() => ({
          success: false,
          added: 0,
          error: t.addError,
        }));
        next.added += answer.added;
        if (answer.success) {
          next.someInFull = true;
        } else {
          next.problems.push({ variantId, label, message: answer.error ?? t.addError });
          if (!answer.added) next.failedIds.push(variantId);
        }
      }
      if (next.problems.length && !mounted.current) {
        toast.error(t.matrix.partial, {
          description: next.problems
            .map(({ label, message }) => (label ? `${label}: ${message}` : message))
            .join(" "),
        });
      }
      setResult(next.problems.length ? next : null);
      onDone(next);
    });

  return { addLines, isPending, result, clearResult: () => setResult(null) };
}
