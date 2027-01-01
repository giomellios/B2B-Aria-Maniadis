"use client";

import { useActionState } from "react";
import { Button, Input } from "@/design-system";
import { applyPromotionCode, removePromotionCode } from "@/features/cart/services/cart.actions";
import { useT } from "@/lib/i18n/provider";
import { useUnstickRefresh } from "@/lib/utils/use-unstick-refresh";

export function PromotionCodeForm() {
  const t = useT().cart;
  const [state, action, isPending] = useActionState(applyPromotionCode, {});
  useUnstickRefresh(isPending);

  return (
    <form action={action} className="space-y-2">
      <div className="flex gap-2">
        <Input
          type="text"
          name="code"
          aria-label={t.promoTitle}
          placeholder={t.promoPlaceholder}
          defaultValue={state.code}
          aria-invalid={state.error ? true : undefined}
          aria-describedby="promo-error"
          className="flex-1"
          required
        />
        <Button type="submit" disabled={isPending}>
          {t.apply}
        </Button>
      </div>
      {/* Always rendered, so that screen readers announce the message when it appears. */}
      <p id="promo-error" role="alert" className="text-sm text-destructive empty:hidden">
        {state.error}
      </p>
    </form>
  );
}

export function RemovePromotionCodeForm({ code }: { code: string }) {
  const t = useT().cart;
  const [state, action, isPending] = useActionState(removePromotionCode, {});
  useUnstickRefresh(isPending);

  return (
    <form action={action} className="text-right">
      <input type="hidden" name="code" value={code} />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        disabled={isPending}
        className="h-8 text-destructive hover:text-destructive hover:bg-destructive/10"
      >
        {t.remove}
      </Button>
      <p role="alert" className="text-sm text-destructive empty:hidden">
        {state.error}
      </p>
    </form>
  );
}
