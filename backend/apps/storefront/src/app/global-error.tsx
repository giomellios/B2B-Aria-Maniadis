"use client";

import "./[locale]/globals.css";
import { bodyFont } from "@/components/layout/body-font";
import { ErrorMessage } from "@/components/shared/error-message";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n/config";

/** The header or footer failed too, so this replaces the whole document. Browser only. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const first = typeof window === "undefined" ? "" : window.location.pathname.split("/")[1];
  const locale = isLocale(first) ? first : DEFAULT_LOCALE;
  return (
    <html lang={locale}>
      <body className={`${bodyFont.variable} font-sans antialiased`}>
        <ErrorMessage error={error} locale={locale} retry={() => window.location.reload()} />
      </body>
    </html>
  );
}
