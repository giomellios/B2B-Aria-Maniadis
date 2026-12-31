"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button, Input, Label, Textarea } from "@/design-system";
import { ShoppingBag, Check, Spinner, Minus, Plus } from "@/design-system/icons";
import { AddLinesProblems } from "@/features/catalog/components/add-lines-problems";
import { useAddLines } from "@/features/catalog/hooks/use-add-lines";
import {
  commentFieldFor,
  MAX_COMMENT_LENGTH,
  type FacetValueWithComment,
} from "@/features/catalog/utils/comment-field";
import { useT } from "@/lib/i18n/provider";
import { format } from "@/lib/i18n/dictionaries";

interface SingleVariantOrderProps {
  productName: string;
  /** Null while the customer still has to choose options. */
  variant: { id: string; stockLevel: string; facetValues?: FacetValueWithComment[] } | null;
  /** The product's own facet values: a comment-enabled one asks for a comment too. */
  productFacetValues?: FacetValueWithComment[];
  /** Start in the quantity field with the 1 selected, so typing replaces it. */
  focusQuantity?: boolean;
  /** Everything asked for was added. */
  onAdded?: () => void;
}

/** Quantity, comment (if the variant asks for one) and the add button, for one variant. */
export function SingleVariantOrder({
  productName,
  variant,
  productFacetValues,
  focusQuantity = false,
  onAdded,
}: SingleVariantOrderProps) {
  const t = useT();
  const { addLines, isPending, result, clearResult } = useAddLines();
  const [isAdded, setIsAdded] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [comment, setComment] = useState("");
  const quantityRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusQuantity) quantityRef.current?.select();
  }, [focusQuantity]);

  const inStock = variant !== null && variant.stockLevel !== "OUT_OF_STOCK";
  const commentField = variant ? commentFieldFor(variant.facetValues, productFacetValues) : null;
  const missingComment = Boolean(commentField?.required && !comment.trim());
  const canAdd = inStock && quantity > 0 && !missingComment && !isPending;

  const changeQuantity = (next: number) => {
    clearResult();
    setQuantity(next);
  };

  const submit = () => {
    if (!variant || !canAdd) return;
    addLines(
      [{ variantId: variant.id, quantity, comment: commentField ? comment : undefined }],
      ({ problems, failedIds }) => {
        if (failedIds.length) return;
        // Also after a partly added line: what is left of it is not in stock.
        setQuantity(1);
        setComment("");
        if (problems.length) return;
        setIsAdded(true);
        setTimeout(() => setIsAdded(false), 2000);
        toast.success(t.product.added, {
          description: format(t.product.addedDescription, { qty: quantity, name: productName }),
        });
        onAdded?.();
      }
    );
  };

  return (
    <form
      className="space-y-8"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {/* Comment asked for by the variant's facet values (e.g. embroidery text) */}
      {commentField && inStock && (
        <div className="space-y-2">
          <Label htmlFor="variant-comment" className="text-sm font-semibold">
            {commentField.label}
            <span className="font-normal text-muted-foreground">
              {" "}
              · {commentField.required ? t.product.comment.required : t.product.comment.optional}
            </span>
          </Label>
          <Textarea
            id="variant-comment"
            value={comment}
            placeholder={commentField.placeholder}
            maxLength={MAX_COMMENT_LENGTH}
            required={commentField.required}
            disabled={isPending}
            onChange={(e) => setComment(e.target.value)}
          />
          {missingComment && (
            <p className="text-sm text-muted-foreground">{t.product.comment.missing}</p>
          )}
        </div>
      )}

      <AddLinesProblems result={result} />

      {/* Quantity Selector + Add to Cart Button */}
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <div className="flex shrink-0 items-center rounded-md border border-input bg-card">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-12 w-11 rounded-none rounded-l-md"
            aria-label={t.product.decrease}
            disabled={!inStock || isPending || quantity <= 1}
            onClick={() => changeQuantity(Math.max(1, quantity - 1))}
          >
            <Minus className="h-4 w-4" />
          </Button>

          <Input
            ref={quantityRef}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            aria-label={t.product.quantity}
            value={quantity || ""}
            disabled={!inStock}
            readOnly={isPending}
            onChange={(e) => changeQuantity(Number(e.target.value.replace(/\D/g, "").slice(0, 4)))}
            onBlur={() => {
              if (!quantity) setQuantity(1);
            }}
            className="h-12 w-14 rounded-none border-y-0 border-x bg-transparent text-center font-semibold tabular-nums shadow-none hover:border-input focus-visible:ring-0"
          />

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-12 w-11 rounded-none rounded-r-md"
            aria-label={t.product.increase}
            disabled={!inStock || isPending}
            onClick={() => changeQuantity(quantity + 1)}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        <Button type="submit" size="lg" className="h-12 min-w-52 flex-1" disabled={!canAdd}>
          {isAdded ? (
            <span
              key="added"
              className="flex items-center gap-2 animate-in fade-in-0 zoom-in-95 duration-300"
            >
              <Check className="h-5 w-5" />
              {t.product.added}
            </span>
          ) : (
            <span key="add" className="flex items-center gap-2 animate-in fade-in-0 duration-300">
              {isPending ? (
                <Spinner className="h-5 w-5 animate-spin" />
              ) : (
                <ShoppingBag className="h-5 w-5" />
              )}
              {isPending
                ? t.product.adding
                : !variant
                  ? t.product.selectOptions
                  : !inStock
                    ? t.catalog.outOfStock
                    : t.product.addToCart}
            </span>
          )}
        </Button>
      </div>
    </form>
  );
}
