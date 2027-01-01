import { format, type Dictionary } from "@/lib/i18n/dictionaries";

/** An error answer of the Shop API (ErrorResult), with the extra fields that its text needs. */
interface ShopError {
  errorCode?: string;
  /** OrderInterceptorError: written by our own server plugins, already in the customer's language. */
  interceptorError?: string;
  /** OrderLimitError. */
  maxItems?: number;
}

/**
 * The customer's text for a Shop API error. Vendure's own `message` has no Greek translation, so it
 * is never shown: `errorCode` picks a text from the dictionary (`errors`), or else `fallback`.
 */
export function errorText(
  error: object | null | undefined,
  t: Dictionary,
  fallback: string = t.common.unexpectedError
): string {
  const { errorCode, interceptorError, maxItems } = (error ?? {}) as ShopError;
  if (interceptorError) return interceptorError;
  const texts: Record<string, string> = t.errors;
  const text = errorCode && Object.hasOwn(texts, errorCode) ? texts[errorCode] : fallback;
  return maxItems === undefined ? text : format(text, { maxItems });
}

/**
 * The customer's text for why an order could not move to payment. Our own checks (the carrier
 * details) answer in the customer's language and are kept; Vendure's are English and start with
 * "Cannot transition" or "Can only transition".
 */
export function transitionErrorText(transitionError: string, t: Dictionary): string {
  const outOfStock = transitionError.match(/insufficient stock of (.+)$/)?.[1];
  if (outOfStock) return format(t.checkout.errors.stock, { names: outOfStock });
  return !transitionError || /^(Cannot|Can only) transition/.test(transitionError)
    ? t.checkout.errors.tryAgain
    : transitionError;
}
