import { NextResponse, type NextRequest } from "next/server";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  LOCALE_HEADER,
  isLocale,
  stripLocale,
} from "@/lib/i18n/config";
import { requiresSignIn } from "@/lib/config/members-only";

// Same cookie as serverEnv.authTokenCookie (env.server.ts is server-only and also needs the API URL).
const AUTH_TOKEN_COOKIE = process.env.VENDURE_AUTH_TOKEN_COOKIE || "vendure-auth-token";

/**
 * Every page lives under /el/... or /en/....
 * - A URL without a locale (e.g. a link from a Vendure email) is redirected to the visitor's
 *   saved language, or Greek by default.
 * - Product, catalogue, order and account pages without a session cookie are redirected to sign-in, which
 *   comes back to them afterwards. (Only a quick check: the pages verify the session itself.)
 * - Requests with a locale get an x-locale header, so Server Actions and the Vendure API client
 *   (which cannot read route params) know which language to use.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const first = pathname.split("/")[1];

  if (!isLocale(first)) {
    const saved = request.cookies.get(LOCALE_COOKIE)?.value;
    const locale = isLocale(saved) ? saved : DEFAULT_LOCALE;
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    url.search = search;
    return NextResponse.redirect(url);
  }

  const path = stripLocale(pathname);
  if (requiresSignIn(path) && !request.cookies.has(AUTH_TOKEN_COOKIE)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${first}/sign-in`;
    url.search = new URLSearchParams({ redirectTo: `${path}${search}` }).toString();
    return NextResponse.redirect(url);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(LOCALE_HEADER, first);
  const response = NextResponse.next({ request: { headers: requestHeaders } });

  // Remember the language of pages the visitor opens (only full page loads accept text/html).
  // Next.js also prefetches the other language in the background, which must not change it; it
  // hides its own prefetch headers from the proxy. In-app switches: see LanguageSwitcher.
  const isPageLoad = request.headers.get("accept")?.includes("text/html") ?? false;
  if (isPageLoad && request.cookies.get(LOCALE_COOKIE)?.value !== first) {
    response.cookies.set(LOCALE_COOKIE, first, {
      path: "/",
      maxAge: LOCALE_COOKIE_MAX_AGE,
      sameSite: "lax",
    });
  }
  return response;
}

export const config = {
  // Everything except API routes, Next.js internals and files with an extension (logo.png, favicon.ico…)
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
