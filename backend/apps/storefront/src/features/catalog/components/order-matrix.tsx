"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button, Label, Textarea } from "@/design-system";
import { Check, Spinner } from "@/design-system/icons";
import { AddLinesProblems } from "@/features/catalog/components/add-lines-problems";
import { useAddLines } from "@/features/catalog/hooks/use-add-lines";
import { Price } from "@/components/shared/price";
import { useT } from "@/lib/i18n/provider";
import { format } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";
import {
  commentFieldFor,
  MAX_COMMENT_LENGTH,
  type CommentField,
  type FacetValueWithComment,
} from "@/features/catalog/utils/comment-field";

interface Option {
  id: string;
  code: string;
  name: string;
}

interface Variant {
  id: string;
  sku: string;
  currencyCode: string;
  price: number;
  stockLevel: string;
  featuredAsset?: { preview: string } | null;
  facetValues?: FacetValueWithComment[];
  options: Array<{ id: string; group: { code: string } }>;
}

export interface OrderMatrixProps {
  /** The first option group runs down the rows (colour), the second across (finish), if any. */
  rows: { code: string; name: string; options: Option[] };
  columns?: { code: string; name: string; options: Option[] };
  variants: Variant[];
  /** The product's own facet values: a comment-enabled one asks every cell for a comment. */
  productFacetValues?: FacetValueWithComment[];
  /** Called with the option codes of the focused cell, by option group code. */
  onCellFocus?: (optionCodes: Record<string, string>) => void;
  /** Keep the total and the add button in view while the grid scrolls (inside a window). */
  stickyActions?: boolean;
  /** Everything asked for was added. */
  onAdded?: () => void;
}

/**
 * The B2B way to order one product code: every colour × finish as a cell with a quantity, and one
 * action that adds the whole mixed run (one order line per cell) through the same addToCart call.
 */
export function OrderMatrix({
  rows,
  columns,
  variants,
  productFacetValues,
  onCellFocus,
  stickyActions = false,
  onAdded,
}: OrderMatrixProps) {
  /** The colour's own picture, so a row reads by sight and not only by its stock abbreviation. */
  const rowImage = (row: Option) =>
    variants.find((v) => v.featuredAsset?.preview && v.options.some((o) => o.id === row.id))
      ?.featuredAsset?.preview;
  const t = useT();
  const m = t.product.matrix;
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  // Comment per question (CommentField.key), shared by all the chosen cells that ask it.
  const [comments, setComments] = useState<Record<string, string>>({});
  const { addLines, isPending, result, clearResult } = useAddLines();
  const [justAdded, setJustAdded] = useState<number | null>(null);

  const cols = columns?.options ?? [null];
  const variantAt = (row: Option, col: Option | null) =>
    variants.find(
      (v) =>
        v.options.some((o) => o.id === row.id) && (!col || v.options.some((o) => o.id === col.id))
    );

  const currencyCode = variants[0]?.currencyCode;
  const prices = variants.map((v) => v.price);
  const minPrice = Math.min(...prices);
  const samePrice = prices.every((p) => p === minPrice);

  // Prices usually follow the finish (e.g. embroidery costs more), so a column whose variants all
  // cost the same shows its price in the header; any cell that differs shows its own price.
  const columnPrice = (col: Option | null): number | undefined => {
    if (samePrice) return minPrice;
    const inColumn = rows.options
      .map((row) => variantAt(row, col)?.price)
      .filter((p): p is number => p !== undefined);
    return inColumn.length > 0 && inColumn.every((p) => p === inColumn[0])
      ? inColumn[0]
      : undefined;
  };
  const columnPrices = new Map(cols.map((col) => [col?.id ?? "qty", columnPrice(col)]));

  const chosen = useMemo(
    () =>
      variants
        .map((v) => ({ variant: v, qty: quantities[v.id] ?? 0 }))
        .filter(({ qty }) => qty > 0),
    [variants, quantities]
  );
  const commentFields = useMemo(
    () => new Map(variants.map((v) => [v.id, commentFieldFor(v.facetValues, productFacetValues)])),
    [variants, productFacetValues]
  );
  // The questions the chosen cells ask, each with how many lines it applies to.
  const commentGroups = useMemo(() => {
    const groups = new Map<string, { field: CommentField; lines: number }>();
    for (const { variant } of chosen) {
      const field = commentFields.get(variant.id);
      if (!field) continue;
      const group = groups.get(field.key) ?? { field, lines: 0 };
      group.lines += 1;
      groups.set(field.key, group);
    }
    return [...groups.values()];
  }, [chosen, commentFields]);
  const missingComment = commentGroups.some(
    ({ field }) => field.required && !comments[field.key]?.trim()
  );
  const pieces = chosen.reduce((sum, { qty }) => sum + qty, 0);
  const total = chosen.reduce((sum, { variant, qty }) => sum + variant.price * qty, 0);

  const lineLabel = (variant: Variant) =>
    [rows, columns]
      .map((group) => group?.options.find((o) => variant.options.some((v) => v.id === o.id))?.name)
      .filter(Boolean)
      .join(", ");

  const addAll = () =>
    addLines(
      chosen.map(({ variant, qty }) => {
        const commentKey = commentFields.get(variant.id)?.key;
        return {
          variantId: variant.id,
          quantity: qty,
          comment: commentKey ? comments[commentKey] : undefined,
          label: lineLabel(variant),
        };
      }),
      ({ added, problems, failedIds }) => {
        // Keep only what is not in the cart, so that adding again doesn't add the rest twice.
        setQuantities((prev) => Object.fromEntries(failedIds.map((id) => [id, prev[id] ?? 0])));
        if (problems.length) return;
        toast.success(m.added(added));
        setComments({});
        setJustAdded(added);
        setTimeout(() => setJustAdded(null), 2500);
        onAdded?.();
      }
    );

  return (
    <section aria-labelledby="matrix-title" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="matrix-title" className="text-base font-semibold">
          {m.title}
        </h2>
        <p className="text-sm tabular-nums text-muted-foreground">
          {samePrice ? (
            <>
              <span className="text-foreground">
                <Price value={minPrice} currencyCode={currencyCode} />
              </span>{" "}
              {m.perPiece}
            </>
          ) : (
            <PriceFrom value={minPrice} template={m.fromPerPiece} currencyCode={currencyCode} />
          )}
        </p>
      </div>
      <p className="text-sm text-muted-foreground">{m.hint}</p>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-base">
          <thead>
            <tr>
              <th
                scope="col"
                className="h-10 pr-4 text-left text-sm font-normal text-muted-foreground"
              >
                {rows.name}
              </th>
              {cols.map((col) => {
                const headerPrice = samePrice ? undefined : columnPrices.get(col?.id ?? "qty");
                return (
                  <th
                    key={col?.id ?? "qty"}
                    scope="col"
                    className="h-10 px-1 text-right align-bottom text-sm font-normal text-muted-foreground"
                  >
                    {col?.name ?? t.common.qty}
                    {headerPrice !== undefined && (
                      <span className="block font-medium tabular-nums text-foreground">
                        <Price value={headerPrice} currencyCode={currencyCode} />
                      </span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.options.map((row) => (
              <tr key={row.id} className="border-t border-border">
                <th scope="row" className="py-2 pr-2 text-left font-medium sm:pr-4">
                  <span className="flex items-center gap-2 sm:gap-3">
                    {rowImage(row) ? (
                      <Image
                        src={rowImage(row)!}
                        alt=""
                        width={40}
                        height={40}
                        className="size-10 shrink-0 rounded-md bg-white object-contain"
                      />
                    ) : (
                      <span aria-hidden className="size-10 shrink-0 rounded-md bg-white" />
                    )}
                    {row.name}
                  </span>
                </th>
                {cols.map((col) => {
                  const variant = variantAt(row, col);
                  const label = format(m.cellLabel, { colour: row.name, finish: col?.name ?? "" });
                  if (!variant) {
                    return (
                      <td
                        key={col?.id ?? "qty"}
                        className="px-1 py-2 text-right text-muted-foreground"
                        title={m.unavailable}
                      >
                        <span aria-label={m.unavailable}>—</span>
                      </td>
                    );
                  }
                  const out = variant.stockLevel === "OUT_OF_STOCK";
                  const qty = quantities[variant.id] ?? 0;
                  const ownPrice =
                    columnPrices.get(col?.id ?? "qty") === variant.price
                      ? undefined
                      : variant.price;
                  return (
                    <td key={variant.id} className="px-1 py-2 text-right">
                      {out ? (
                        <span className="text-xs text-muted-foreground sm:text-sm">{m.out}</span>
                      ) : (
                        <span className="inline-flex flex-col items-end gap-0.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            aria-label={label}
                            title={variant.sku}
                            value={qty || ""}
                            placeholder="0"
                            onFocus={() =>
                              onCellFocus?.({
                                [rows.code]: row.code,
                                ...(columns && col && { [columns.code]: col.code }),
                              })
                            }
                            readOnly={isPending}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                              clearResult();
                              setQuantities((prev) => ({
                                ...prev,
                                [variant.id]: Number(digits) || 0,
                              }));
                            }}
                            className={cn(
                              "h-11 w-16 rounded-md bg-field px-2 text-right tabular-nums outline-none transition-colors placeholder:text-muted-foreground/70 hover:bg-field-hover focus-visible:bg-field-hover focus-visible:ring-2 focus-visible:ring-ring/60",
                              qty > 0 && "bg-field-hover font-semibold text-gold"
                            )}
                          />
                          {ownPrice !== undefined && (
                            <span className="text-xs tabular-nums text-muted-foreground">
                              <Price value={ownPrice} currencyCode={currencyCode} />
                            </span>
                          )}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {commentGroups.map(({ field, lines }) => {
        const id = `comment-${field.key}`;
        return (
          <div key={field.key} className="space-y-2">
            <Label htmlFor={id} className="text-sm font-semibold">
              {field.label}
              <span className="font-normal text-muted-foreground">
                {" "}
                · {field.required ? t.product.comment.required : t.product.comment.optional}
              </span>
            </Label>
            <Textarea
              id={id}
              value={comments[field.key] ?? ""}
              placeholder={field.placeholder}
              maxLength={MAX_COMMENT_LENGTH}
              required={field.required}
              aria-describedby={`${id}-hint`}
              onChange={(e) => setComments((prev) => ({ ...prev, [field.key]: e.target.value }))}
            />
            <p id={`${id}-hint`} className="text-sm text-muted-foreground">
              {t.product.comment.appliesTo(lines)}
            </p>
          </div>
        );
      })}

      <AddLinesProblems result={result} />

      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-4 bg-card p-4",
          stickyActions
            ? "sticky bottom-0 -mx-4 border-t border-border sm:-mx-6 sm:px-6"
            : "rounded-xl"
        )}
      >
        <p className="text-base tabular-nums" aria-live="polite">
          {pieces > 0 && missingComment ? (
            <span className="text-muted-foreground">{t.product.comment.missingMatrix}</span>
          ) : pieces ? (
            <>
              <span className="font-semibold">{m.summary(pieces, chosen.length)}</span>
              <span className="text-muted-foreground"> · </span>
              <span title={m.estimate}>
                ≈ <Price value={total} currencyCode={currencyCode} /> {t.common.exclVat}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">{m.empty}</span>
          )}
        </p>
        <div className="flex max-w-full items-center gap-3">
          {pieces > 0 && !isPending && (
            <button
              type="button"
              onClick={() => {
                setQuantities({});
                setComments({});
              }}
              className="link-underline text-sm text-muted-foreground"
            >
              {m.clear}
            </button>
          )}
          <Button
            size="lg"
            className="h-auto min-h-12 min-w-0 shrink whitespace-normal px-4 text-sm leading-tight sm:px-7 sm:text-base"
            disabled={!pieces || missingComment || isPending}
            onClick={addAll}
          >
            {isPending ? (
              <>
                <Spinner className="size-5 animate-spin" />
                {m.adding}
              </>
            ) : justAdded ? (
              <>
                <Check className="size-5" />
                {m.added(justAdded)}
              </>
            ) : (
              m.add(pieces)
            )}
          </Button>
        </div>
      </div>
    </section>
  );
}

function PriceFrom({
  value,
  template,
  currencyCode,
}: {
  value: number;
  template: string;
  currencyCode?: string;
}) {
  const [before, after] = template.split("{price}");
  return (
    <>
      {before}
      <span className="text-foreground">
        <Price value={value} currencyCode={currencyCode} />
      </span>
      {after}
    </>
  );
}
