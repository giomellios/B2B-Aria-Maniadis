"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/design-system";
import { Minus, Plus, X } from "@/design-system/icons";
import { adjustQuantity, removeFromCart } from "@/features/cart/services/cart.actions";
import { useT } from "@/lib/i18n/provider";
import { useUnstickRefresh } from "@/lib/utils/use-unstick-refresh";

/** How long to wait for another press or digit before saving. */
const PRESS_PAUSE = 400;
const TYPING_PAUSE = 800;

interface CartLineControlsProps {
  lineId: string;
  /** The quantity on the server when the cart was last rendered. */
  quantity: number;
  /** Product and options, to name the line in messages and labels. */
  name: string;
}

/**
 * Quantity and remove button of one cart line. The field shows a change at once; only the last
 * value is saved, after a short pause. A line never has two saves under way: what changes meanwhile
 * is saved afterwards, so an older answer can't overwrite a newer one.
 */
export function CartLineControls({ lineId, quantity, name }: CartLineControlsProps) {
  const t = useT();
  const [text, setText] = useState(String(quantity));
  /** A change is waiting or being saved, so the field is ahead of the server. */
  const [isChanging, setIsChanging] = useState(false);
  const [isSavePending, startSaving] = useTransition();
  const [isRemoving, startRemoving] = useTransition();
  useUnstickRefresh(isSavePending || isRemoving);

  // A new quantity from the server (also from another tab), unless the customer is changing it.
  const [lastQuantity, setLastQuantity] = useState(quantity);
  if (quantity !== lastQuantity) {
    setLastQuantity(quantity);
    if (!isChanging) setText(String(quantity));
  }

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The value still to be saved. */
  const waiting = useRef<number | null>(null);
  const isSaving = useRef(false);
  /** Counts the customer's changes, to see whether there was one while saving. */
  const edits = useRef(0);
  /** What the server last said, to go back to. */
  const saved = useRef(quantity);
  useEffect(() => {
    saved.current = quantity;
  }, [quantity]);

  const saveAll = async () => {
    isSaving.current = true;
    let sentAt = edits.current;
    while (waiting.current !== null) {
      const wanted = waiting.current;
      sentAt = edits.current;
      waiting.current = null;
      const answer = await adjustQuantity(lineId, wanted).catch(() => ({
        quantity: undefined,
        error: t.common.unexpectedError,
      }));
      if (answer.quantity !== undefined) saved.current = answer.quantity;
      // A newer change makes this answer out of date; its own answer follows.
      if (edits.current === sentAt) {
        setText(String(saved.current));
        if (answer.error) toast.error(answer.error, { id: `line-${lineId}`, description: name });
      }
    }
    isSaving.current = false;
    // Otherwise the field was emptied meanwhile: finish() or the next digit takes over.
    if (edits.current === sentAt) setIsChanging(false);
  };

  const save = () => {
    clearTimeout(timer.current);
    if (!isSaving.current) startSaving(saveAll);
  };

  const change = (next: number, pause: number) => {
    edits.current += 1;
    waiting.current = next;
    setIsChanging(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(save, pause);
  };

  const type = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 4);
    setText(digits);
    if (Number(digits) > 0) return change(Number(digits), TYPING_PAUSE);
    // Empty or 0 is never saved: the customer is still typing, or the old value comes back.
    edits.current += 1;
    clearTimeout(timer.current);
    waiting.current = null;
    setIsChanging(true);
  };

  /** Enter, or leaving the controls: save now. */
  const finish = () => {
    if (waiting.current !== null) save();
    else if (!isSaving.current) {
      setText(String(saved.current));
      setIsChanging(false);
    }
  };

  // Leaving the page within the pause must not lose the change.
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });
  useEffect(() => () => finishRef.current(), []);

  const press = (step: 1 | -1) => {
    const next = Math.max(1, (Number(text) || saved.current) + step);
    setText(String(next));
    change(next, PRESS_PAUSE);
  };

  const remove = () =>
    startRemoving(async () => {
      clearTimeout(timer.current);
      waiting.current = null;
      const answer = await removeFromCart(lineId).catch(() => ({
        error: t.common.unexpectedError,
      }));
      if (!answer.error) return;
      setText(String(saved.current));
      setIsChanging(false);
      toast.error(answer.error, { id: `line-${lineId}`, description: name });
    });

  return (
    <div
      role="group"
      aria-label={name}
      className="col-span-2 col-start-2 flex items-center gap-1 sm:col-auto"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) finish();
      }}
    >
      <Button
        variant="secondary"
        size="icon"
        className="size-10"
        aria-label={t.product.decrease}
        disabled={isRemoving || (Number(text) || quantity) <= 1}
        onClick={() => press(-1)}
      >
        <Minus className="size-4" />
      </Button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        enterKeyHint="done"
        aria-label={t.product.quantity}
        value={text}
        readOnly={isRemoving}
        onFocus={(event) => event.target.select()}
        onChange={(event) => type(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") finish();
        }}
        className="h-10 w-14 rounded-md bg-field px-1 text-center text-base font-semibold tabular-nums outline-none transition-colors hover:bg-field-hover focus-visible:bg-field-hover focus-visible:ring-2 focus-visible:ring-ring/60"
      />
      <Button
        variant="secondary"
        size="icon"
        className="size-10"
        aria-label={t.product.increase}
        disabled={isRemoving}
        onClick={() => press(1)}
      >
        <Plus className="size-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="ml-2 size-10 text-muted-foreground hover:text-destructive"
        aria-label={t.cart.remove}
        disabled={isRemoving}
        onClick={remove}
      >
        <X className="size-5" />
      </Button>
    </div>
  );
}
