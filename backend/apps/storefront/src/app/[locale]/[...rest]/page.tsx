import { notFound } from "next/navigation";
import { Suspense } from "react";

/**
 * Unknown URLs inside a locale (e.g. /el/does-not-exist) render the localized not-found page.
 *
 * notFound() must be called inside <Suspense>. Otherwise Next.js prerenders an error page without
 * the header and footer data, and the browser fails with "Connection closed". The price is that
 * the page answers with status 200 and a noindex tag. (global-not-found.tsx gives a real 404 in
 * `next start`, but an empty page on Vercel.)
 */
export default function CatchAllPage() {
  return (
    <Suspense>
      <Missing />
    </Suspense>
  );
}

function Missing(): never {
  notFound();
}
