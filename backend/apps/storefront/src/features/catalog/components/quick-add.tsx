"use client";

import { useEffect, useRef, useState } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/design-system";
import { Plus, Spinner } from "@/design-system/icons";
import { OrderMatrix } from "@/features/catalog/components/order-matrix";
import { SingleVariantOrder } from "@/features/catalog/components/single-variant-order";
import {
  loadQuickAddProduct,
  type QuickAddProduct,
} from "@/features/catalog/services/quick-add.actions";
import { orderModeFor } from "@/features/catalog/utils/order-mode";
import { Price } from "@/components/shared/price";
import { format } from "@/lib/i18n/dictionaries";
import { Link } from "@/lib/i18n/navigation";
import { useT } from "@/lib/i18n/provider";

interface QuickAddProps {
  slug: string;
  name: string;
  code: string;
  inStock: boolean;
}

/**
 * The "Add" button of a product card in the category and search lists: a window with the product's
 * quantities, on top of the list. The product is loaded only when the button is pressed.
 */
export function QuickAdd({ slug, name, code, inStock }: QuickAddProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [product, setProduct] = useState<QuickAddProduct | "loading" | "error">("loading");
  const request = useRef(0);

  // Next keeps the page alive in the background when the customer leaves it (cacheComponents):
  // close the window then, so it isn't open when they come back.
  useEffect(() => () => setOpen(false), []);

  const load = async () => {
    const id = ++request.current;
    setProduct("loading");
    const loaded = await loadQuickAddProduct(slug).catch(() => null);
    if (id === request.current) setProduct(loaded ?? "error");
  };

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) void load();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="secondary"
          className="h-11 w-full"
          disabled={!inStock}
          aria-label={format(inStock ? t.catalog.quickAdd.label : t.catalog.quickAdd.outLabel, {
            name: `${code} ${name}`,
          })}
        >
          {inStock && <Plus />}
          {inStock ? t.catalog.quickAdd.button : t.catalog.outOfStock}
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="shrink-0 border-b border-border py-4 pl-4 pr-12 text-left sm:pl-6">
          <DialogTitle className="leading-snug">{name}</DialogTitle>
          <DialogDescription>
            {t.product.matrix.code} {code}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto px-4 pt-4 sm:px-6">
          {product === "loading" ? (
            <p
              role="status"
              className="flex min-h-40 items-center justify-center gap-3 pb-4 text-muted-foreground"
            >
              <Spinner className="size-5 animate-spin" />
              {t.common.loading}
            </p>
          ) : product === "error" ? (
            <div
              role="alert"
              className="flex min-h-40 flex-col items-center justify-center gap-4 pb-4 text-center"
            >
              <p>{t.catalog.quickAdd.loadError}</p>
              <Button variant="secondary" onClick={load}>
                {t.catalog.quickAdd.retry}
              </Button>
            </div>
          ) : (
            <QuickAddForm
              product={product}
              slug={slug}
              name={name}
              onClose={() => setOpen(false)}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function QuickAddForm({
  product,
  slug,
  name,
  onClose,
}: {
  product: QuickAddProduct;
  slug: string;
  name: string;
  onClose: () => void;
}) {
  const t = useT();
  const mode = orderModeFor(product);
  const [variant] = product.variants;
  // The list can be behind the real stock, so a product may turn out to be sold out only here.
  const soldOut = product.variants.every((v) => v.stockLevel === "OUT_OF_STOCK");

  if (soldOut || mode === "options") {
    return (
      <div className="space-y-4 pb-6">
        <p>{soldOut ? t.catalog.quickAdd.soldOut : t.catalog.quickAdd.manyOptions}</p>
        <Button asChild variant={soldOut ? "secondary" : "default"}>
          <Link href={`/product/${slug}`} onClick={onClose}>
            {t.catalog.quickAdd.openProduct}
          </Link>
        </Button>
      </div>
    );
  }

  if (mode === "matrix") {
    return (
      <OrderMatrix
        rows={product.optionGroups[0]}
        columns={product.optionGroups[1]}
        variants={product.variants}
        productFacetValues={product.facetValues}
        stickyActions
        onAdded={onClose}
      />
    );
  }

  return (
    <div className="space-y-4 pb-6">
      <p className="text-2xl font-semibold tabular-nums">
        <Price value={variant.price} currencyCode={variant.currencyCode} />
        <span className="ml-2 text-sm font-normal text-muted-foreground">{t.common.exclVat}</span>
      </p>
      <SingleVariantOrder
        productName={name}
        variant={variant}
        productFacetValues={product.facetValues}
        focusQuantity
        onAdded={onClose}
      />
    </div>
  );
}
