"use client";

import { toast } from "sonner";
import { Copy } from "@/design-system/icons";
import { useT } from "@/lib/i18n/provider";

/** Small button that copies `value`. `name` says what is copied, e.g. "IBAN". */
export function CopyButton({ value, name }: { value: string; name: string }) {
  const t = useT().paymentInstructions;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${t.copied}: ${name}`);
    } catch {
      // Clipboard blocked: the value is on screen and selectable anyway.
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`${t.copy}: ${name}`}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm text-muted-foreground transition-colors hover:bg-field-hover hover:text-foreground"
    >
      <Copy className="size-4" />
      {t.copy}
    </button>
  );
}
