import { cacheLife, cacheTag } from "next/cache";
import { ForbiddenError, query } from "@/lib/api/client";
import type { Locale } from "@/lib/i18n/config";

import {
  GetActiveChannelQuery,
  GetAvailableCountriesQuery,
  GetCategoryTreeQuery,
  GetTopCollectionsQuery,
} from "@/lib/queries/shared-queries";

/**
 * Check if an error is a connection error (API server not reachable)
 */
export function isConnectionError(error: unknown): boolean {
  // Errors thrown inside a "use cache" function reach the caller rebuilt as a plain Error that
  // keeps only name and message, so match on those rather than `instanceof TypeError`.
  if (error instanceof Error && error.name === "TypeError" && error.message === "fetch failed")
    return true;
  if (
    error instanceof Error &&
    "code" in error &&
    (error as NodeJS.ErrnoException).code === "ECONNREFUSED"
  )
    return true;
  if (error instanceof AggregateError) return error.errors.some((e) => isConnectionError(e));
  if (error instanceof Error && "cause" in error) return isConnectionError(error.cause);
  return false;
}

/**
 * Get the active channel with caching enabled.
 * Channel configuration rarely changes, so we cache it for 1 hour.
 */
export async function getActiveChannelCached(languageCode: Locale) {
  try {
    return await fetchActiveChannel(languageCode);
  } catch (error) {
    if (isConnectionError(error)) {
      console.warn("Vendure API not reachable — returning null for active channel");
      return null;
    }
    throw error;
  }
}

/*
 * The "use cache" functions below throw when Vendure can't be reached, and the exported wrappers
 * turn that into a fallback. A thrown error is never cached, so a cold start on Render only
 * empties the page it hits instead of being stored for hours.
 */

async function fetchActiveChannel(languageCode: Locale) {
  "use cache";
  cacheLife("hours");
  const result = await query(GetActiveChannelQuery, undefined, { languageCode });
  return result.data.activeChannel;
}

/**
 * Get available countries with caching enabled.
 * Countries list never changes, so we cache it with max duration.
 */
export async function getAvailableCountriesCached(languageCode: Locale) {
  try {
    return await fetchAvailableCountries(languageCode);
  } catch (error) {
    if (isConnectionError(error)) {
      console.warn("Vendure API not reachable — returning empty countries list");
      return [];
    }
    throw error;
  }
}

async function fetchAvailableCountries(languageCode: Locale) {
  "use cache";
  cacheLife("max");
  cacheTag("countries");
  const result = await query(GetAvailableCountriesQuery, undefined, { languageCode });
  const countries = result.data.availableCountries || [];
  // An empty list means something is wrong upstream: don't keep it for "max".
  if (countries.length === 0) throw new Error("No countries returned by Vendure");
  return countries;
}

/**
 * Get top-level collections with caching enabled.
 * Collections rarely change, so we cache them for 1 day.
 * Empty for visitors who are not signed in (`token`: the customer's auth token): the Shop API
 * only answers signed-in customers.
 */
export async function getTopCollections(languageCode: Locale, token: string | undefined) {
  if (!token) return [];
  try {
    const result = await query(GetTopCollectionsQuery, undefined, {
      revalidateSeconds: 60 * 60 * 24,
      languageCode,
      token,
    });
    return result.data.collections.items;
  } catch (error) {
    if (error instanceof ForbiddenError) return [];
    if (isConnectionError(error)) {
      console.warn("Vendure API not reachable — returning empty collections");
      return [];
    }
    throw error;
  }
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  children: Category[];
}

/**
 * The category menu: every public collection, arranged as admins nest and order them in the
 * Dashboard (hide one with its "Private" switch). Cached for a few minutes so Dashboard changes
 * show up quickly; revalidate immediately with the "collections" tag.
 * Empty for visitors who are not signed in (`token`: the customer's auth token): the Shop API
 * only answers signed-in customers.
 */
export async function getCategoryTree(
  languageCode: Locale,
  token: string | undefined
): Promise<Category[]> {
  if (!token) return [];
  try {
    return await fetchCategoryTree(languageCode, token);
  } catch (error) {
    if (error instanceof ForbiddenError) return [];
    if (isConnectionError(error)) {
      console.warn("Vendure API not reachable — returning empty category menu");
      return [];
    }
    throw error;
  }
}

async function fetchCategoryTree(languageCode: Locale, token: string): Promise<Category[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("collections");

  const { data } = await query(GetCategoryTreeQuery, undefined, { languageCode, token });
  type Node = {
    id: string;
    name: string;
    slug: string;
    position: number;
    children?: Node[] | null;
  };
  const toCategories = (nodes: Node[] | null | undefined): Category[] =>
    [...(nodes ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((node) => ({
        id: node.id,
        name: node.name,
        slug: node.slug,
        children: toCategories(node.children),
      }));
  return toCategories(data.collections.items);
}
