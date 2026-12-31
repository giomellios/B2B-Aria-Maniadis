"use client";

import { Button } from "@/design-system";
import { Printer } from "@/design-system/icons";
import { useT } from "@/lib/i18n/provider";

/** Opens the browser's print dialog, where the customer can also choose "Save as PDF". */
export function PrintButton() {
  const t = useT().account.order.print;
  return (
    <Button variant="secondary" size="sm" onClick={() => window.print()}>
      <Printer className="size-4" />
      {t.button}
    </Button>
  );
}
