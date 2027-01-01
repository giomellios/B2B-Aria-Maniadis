import { Suspense } from "react";
import { Toaster } from "@/design-system";
import { bodyFont } from "@/components/layout/body-font";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { MotionProvider } from "@/components/providers/motion-provider";
import { RevealObserver } from "@/components/shared/reveal-observer";
import type { Locale } from "@/lib/i18n/config";
import { LocaleProvider } from "@/lib/i18n/provider";

/** The whole document around a page: header, main, footer. Used by every page and the 404 page. */
export function SiteDocument({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return (
    <html lang={locale}>
      <body
        className={`${bodyFont.variable} font-sans antialiased flex flex-col min-h-screen print:block`}
      >
        <LocaleProvider locale={locale}>
          <MotionProvider>
            <Navbar />
            {/* One main landmark for every page (screen readers jump straight to the content). */}
            <main id="main" className="flex flex-1 flex-col print:block">
              {children}
            </main>
            {/* The footer reads the request's locale and the collections. */}
            <Suspense fallback={null}>
              <Footer />
            </Suspense>
            <Toaster />
            <Suspense fallback={null}>
              <RevealObserver />
            </Suspense>
          </MotionProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
