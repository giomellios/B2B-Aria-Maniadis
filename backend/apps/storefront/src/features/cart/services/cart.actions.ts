"use server";

import { mutate, query } from "@/lib/api/client";
import { ProductByCodeQuery } from "@/features/cart/services/queries";
import { latinizeCode } from "@/features/cart/utils/product-code";
import {
  AddToCartMutation,
  RemoveFromCartMutation,
  AdjustCartItemMutation,
  ApplyPromotionCodeMutation,
  RemovePromotionCodeMutation,
} from "@/features/cart/services/mutations";
import { updateTag } from "next/cache";
import { setAuthToken } from "@/lib/api/auth-token";
import { errorText } from "@/lib/i18n/error-text";
import { getRequestT } from "@/lib/i18n/server";

/**
 * Adds a variant to the active order. `comment` is the customer's answer for the variant's
 * comment-enabled facet values (OrderLine.customFields.comment); lines with different comments
 * stay separate in the order. `added` is the number of pieces that reached the cart: it can be more
 * than 0 when `success` is false, if fewer than `quantity` were in stock.
 */
export async function addToCart(
  variantId: string,
  quantity: number = 1,
  comment?: string
): Promise<{ success: boolean; added: number; error?: string }> {
  try {
    const trimmed = comment?.trim();
    const result = await mutate(
      AddToCartMutation,
      { variantId, quantity, customFields: trimmed ? { comment: trimmed } : undefined },
      { useAuthToken: true }
    );

    if (result.token) {
      await setAuthToken(result.token);
    }

    const answer = result.data.addItemToOrder;
    // Too few in stock: Vendure adds what there is (quantityAvailable) and answers with an error.
    const added =
      answer.__typename === "Order"
        ? quantity
        : answer.__typename === "InsufficientStockError"
          ? answer.quantityAvailable
          : 0;
    if (added > 0) {
      refreshCart();
    }

    if (answer.__typename === "Order") return { success: true, added };
    if (answer.__typename === "InsufficientStockError") {
      const { stock } = (await getRequestT()).product;
      return {
        success: false,
        added,
        error: added > 0 ? stock.partlyAdded(added, quantity) : stock.noneLeft,
      };
    }
    const t = await getRequestT();
    return { success: false, added, error: errorText(answer, t, t.product.addError) };
  } catch {
    return { success: false, added: 0, error: (await getRequestT()).product.addError };
  }
}

/** Refreshes the cart page and the badge, in the answer of the action that calls it. */
function refreshCart() {
  updateTag("cart");
  updateTag("active-order");
}

export async function removeFromCart(lineId: string): Promise<{ error?: string }> {
  const t = await getRequestT();
  try {
    const { data } = await mutate(RemoveFromCartMutation, { lineId }, { useAuthToken: true });
    const answer = data.removeOrderLine;
    return answer.__typename === "Order" ? {} : { error: errorText(answer, t) };
  } catch (error) {
    console.error("removeFromCart failed:", error);
    return { error: t.common.unexpectedError };
  } finally {
    // Also after a failure: the line may already be gone (removed in another tab).
    refreshCart();
  }
}

/**
 * Sets a line's quantity. `quantity` in the answer is what the line has now, if the server said so:
 * with too little stock Vendure lowers it to what there is (0: the line is gone) and also answers
 * with an error.
 */
export async function adjustQuantity(
  lineId: string,
  quantity: number
): Promise<{ quantity?: number; error?: string }> {
  const t = await getRequestT();
  // Server actions can be called with anything; 0 would silently delete the line.
  if (!Number.isInteger(quantity) || quantity < 1) return { error: t.common.unexpectedError };
  try {
    const { data } = await mutate(
      AdjustCartItemMutation,
      { lineId, quantity },
      { useAuthToken: true }
    );
    const answer = data.adjustOrderLine;
    if (answer.__typename === "Order") return { quantity };
    if (answer.__typename === "InsufficientStockError") {
      const left = answer.quantityAvailable;
      return { quantity: left, error: left > 0 ? t.cart.stockLeft(left) : t.cart.stockGone };
    }
    return { error: errorText(answer, t) };
  } catch (error) {
    console.error("adjustQuantity failed:", error);
    return { error: t.common.unexpectedError };
  } finally {
    refreshCart();
  }
}

export interface PromotionCodeState {
  /** The refused code, so that the field keeps it. */
  code?: string;
  error?: string;
}

export async function applyPromotionCode(
  _previous: PromotionCodeState,
  formData: FormData
): Promise<PromotionCodeState> {
  const code = (formData.get("code") as string | null)?.trim();
  if (!code) return {};

  const t = await getRequestT();
  try {
    const { data } = await mutate(
      ApplyPromotionCodeMutation,
      { couponCode: code },
      { useAuthToken: true }
    );
    const answer = data.applyCouponCode;
    if (answer.__typename !== "Order") return { code, error: errorText(answer, t) };
  } catch (error) {
    console.error("applyPromotionCode failed:", error);
    return { code, error: t.common.unexpectedError };
  }
  refreshCart();
  return {};
}

export async function removePromotionCode(
  _previous: PromotionCodeState,
  formData: FormData
): Promise<PromotionCodeState> {
  const code = formData.get("code") as string | null;
  if (!code) return {};

  try {
    await mutate(RemovePromotionCodeMutation, { couponCode: code }, { useAuthToken: true });
  } catch (error) {
    console.error("removePromotionCode failed:", error);
    return { error: (await getRequestT()).common.unexpectedError };
  }
  refreshCart();
  return {};
}

/**
 * Quick order by catalogue code: the product's page (its order matrix) when the code is a product,
 * otherwise the catalogue search for it (partial codes match SKUs there too).
 */
export async function findByCode(code: string): Promise<string> {
  const clean = code
    .trim()
    .split("-")[0]
    .replace(/[^\p{L}\p{N}]/gu, "");
  if (!clean) return "/search";
  try {
    const { data } = await query(
      ProductByCodeQuery,
      { slug: latinizeCode(clean) },
      { useAuthToken: true }
    );
    if (data.product) return `/product/${data.product.slug}`;
  } catch {
    // Fall through to the search.
  }
  return `/search?q=${encodeURIComponent(code.trim())}`;
}
