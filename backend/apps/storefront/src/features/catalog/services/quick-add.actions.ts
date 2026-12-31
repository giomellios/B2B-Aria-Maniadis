"use server";

import { getProductData } from "@/features/catalog/services/catalog.service";
import { getAuthToken } from "@/lib/api/auth-token";
import { getRequestLocale } from "@/lib/i18n/server";

/** What the quick-add window of a product card needs, or null when it can't be loaded. */
export async function loadQuickAddProduct(slug: string) {
  try {
    const { data } = await getProductData(slug, await getRequestLocale(), await getAuthToken());
    if (!data.product?.variants.length) return null;
    const { facetValues, variants, optionGroups } = data.product;
    return { facetValues, variants, optionGroups };
  } catch {
    return null;
  }
}

export type QuickAddProduct = NonNullable<Awaited<ReturnType<typeof loadQuickAddProduct>>>;
