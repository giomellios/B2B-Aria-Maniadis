"use client";

import { useEffect } from "react";
import { Button } from "@/design-system";
import { dictionaries } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";

/** What a visitor sees when a page fails: a translated message and a way to try again. */
export function ErrorMessage({
  error,
  locale,
  retry,
}: {
  error: Error;
  locale: Locale;
  retry: () => void;
}) {
  const t = dictionaries[locale].errorPage;
  useEffect(() => console.error(error), [error]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 pt-header">
      <div role="alert" className="max-w-md space-y-6 text-center">
        <h1 className="display text-4xl md:text-5xl">{t.title}</h1>
        <p className="text-muted-foreground">{t.text}</p>
        <Button size="lg" onClick={retry}>
          {t.retry}
        </Button>
      </div>
    </div>
  );
}
