/**
 * How a product is ordered: "matrix" (a grid with a quantity per variant), "single" (one variant,
 * one quantity) or "options" (the grid can't show it: the customer picks the options first).
 */
export function orderModeFor(product: {
  variants: readonly unknown[];
  optionGroups: readonly unknown[];
}): "matrix" | "single" | "options" {
  if (product.variants.length === 1) return "single";
  const groups = product.optionGroups.length;
  return product.variants.length > 1 && (groups === 1 || groups === 2) ? "matrix" : "options";
}
