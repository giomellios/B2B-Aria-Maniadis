"use client";

import { useState, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Label, RadioGroup, RadioGroupItem } from "@/design-system";
import { Price } from "@/components/shared/price";
import { useT } from "@/lib/i18n/provider";
import { OrderMatrix } from "@/features/catalog/components/order-matrix";
import { SingleVariantOrder } from "@/features/catalog/components/single-variant-order";
import type { FacetValueWithComment } from "@/features/catalog/utils/comment-field";
import { orderModeFor } from "@/features/catalog/utils/order-mode";

interface ProductInfoProps {
  product: {
    id: string;
    name: string;
    description: string;
    facetValues?: FacetValueWithComment[];
    variants: Array<{
      id: string;
      name: string;
      sku: string;
      currencyCode: string;
      price: number;
      stockLevel: string;
      facetValues?: FacetValueWithComment[];
      options: Array<{
        id: string;
        code: string;
        name: string;
        groupId: string;
        group: {
          id: string;
          code: string;
          name: string;
        };
      }>;
    }>;
    optionGroups: Array<{
      id: string;
      code: string;
      name: string;
      options: Array<{
        id: string;
        code: string;
        name: string;
      }>;
    }>;
  };
  searchParams: { [key: string]: string | string[] | undefined };
  /** "split": header and description beside the order matrix (used when there is no photograph). */
  layout?: "stack" | "split";
}

export function ProductInfo({ product, searchParams, layout = "stack" }: ProductInfoProps) {
  const pathname = usePathname();
  const router = useRouter();
  const currentSearchParams = useSearchParams();
  const t = useT();

  // Initialize selected options from URL
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() => {
    const initialOptions: Record<string, string> = {};

    // Load from URL search params
    product.optionGroups.forEach((group) => {
      const paramValue = searchParams[group.code];
      if (typeof paramValue === "string") {
        // Find the option by code
        const option = group.options.find((opt) => opt.code === paramValue);
        if (option) {
          initialOptions[group.id] = option.id;
        }
      }
    });

    return initialOptions;
  });

  // Follow option changes made elsewhere in the URL (e.g. picking an image selects its colour).
  // Adjusted during render when the URL changes, as React recommends instead of an effect.
  const [lastSearchParams, setLastSearchParams] = useState(currentSearchParams);
  if (currentSearchParams !== lastSearchParams) {
    setLastSearchParams(currentSearchParams);
    const fromUrl: Record<string, string> = {};
    product.optionGroups.forEach((group) => {
      const option = group.options.find((opt) => opt.code === currentSearchParams.get(group.code));
      if (option) {
        fromUrl[group.id] = option.id;
      }
    });
    const next = { ...selectedOptions, ...fromUrl };
    if (Object.keys(next).some((groupId) => next[groupId] !== selectedOptions[groupId])) {
      setSelectedOptions(next);
    }
  }

  // Find the matching variant based on selected options
  const selectedVariant = useMemo(() => {
    if (product.variants.length === 1) {
      return product.variants[0];
    }

    // If not all option groups have a selection, return null
    if (Object.keys(selectedOptions).length !== product.optionGroups.length) {
      return null;
    }

    // Find variant that matches all selected options
    return product.variants.find((variant) => {
      const variantOptionIds = variant.options.map((opt) => opt.id);
      const selectedOptionIds = Object.values(selectedOptions);
      return selectedOptionIds.every((optId) => variantOptionIds.includes(optId));
    });
  }, [selectedOptions, product.variants, product.optionGroups]);

  const handleOptionChange = (groupId: string, optionId: string) => {
    setSelectedOptions((prev) => ({
      ...prev,
      [groupId]: optionId,
    }));

    // Find the option group and option to get their codes
    const group = product.optionGroups.find((g) => g.id === groupId);
    const option = group?.options.find((opt) => opt.id === optionId);

    if (group && option) {
      // Update URL with option code
      const params = new URLSearchParams(currentSearchParams);
      params.set(group.code, option.code);
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    }
  };

  // Catalogue code: the part of the SKU before the colour and finish (A1034-ΜΑΥΡΟ-ΚΕΝΤΗΜΑ → A1034).
  const productCode = product.variants[0]?.sku.split("-")[0] ?? "";

  // Focusing a cell selects its options in the URL, so the gallery shows that variant's picture.
  const showInGallery = (optionCodes: Record<string, string>) => {
    const params = new URLSearchParams(currentSearchParams);
    Object.entries(optionCodes).forEach(([group, option]) => params.set(group, option));
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <div className={layout === "split" ? "grid gap-10 lg:grid-cols-12 lg:gap-5" : "space-y-8"}>
      <div className={layout === "split" ? "min-w-0 space-y-8 lg:col-span-5 lg:pr-8" : "space-y-8"}>
        {/* Product Title */}
        <div className="space-y-3">
          <h1 className="text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.02em] wrap-anywhere md:text-[2rem]">
            {product.name}
          </h1>
          <p className="text-base text-muted-foreground">
            {t.product.matrix.code} <span className="font-medium text-gold">{productCode}</span>
            {" · "}
            {t.product.matrix.skus(product.variants.length)}
          </p>
        </div>

        {/* Product Description */}
        <div className="max-w-[60ch] text-base leading-relaxed wrap-anywhere [&_p+p]:mt-3">
          <div dangerouslySetInnerHTML={{ __html: product.description }} />
        </div>

        {layout === "split" && (
          <div className="flex h-36 flex-col justify-between rounded-xl bg-card p-5">
            <span className="text-[2.5rem] font-semibold leading-none tracking-[-0.02em]">
              {productCode}
            </span>
            <span className="text-base text-muted-foreground">{t.product.noImages}</span>
          </div>
        )}
      </div>
      <div className={layout === "split" ? "min-w-0 lg:col-span-7" : undefined}>
        {orderModeFor(product) === "matrix" ? (
          <OrderMatrix
            rows={product.optionGroups[0]}
            columns={product.optionGroups[1]}
            variants={product.variants}
            productFacetValues={product.facetValues}
            onCellFocus={showInGallery}
          />
        ) : (
          renderSingleVariantOrder()
        )}
      </div>
    </div>
  );

  // A render function, not a component: defined in render, a component would remount (and lose
  // focus) on every keystroke.
  function renderSingleVariantOrder() {
    return (
      <div className="space-y-8">
        {selectedVariant && (
          <p className="text-2xl font-semibold tabular-nums">
            <Price value={selectedVariant.price} currencyCode={selectedVariant.currencyCode} />
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {t.common.exclVat}
            </span>
          </p>
        )}
        {/* Option Groups */}
        {product.optionGroups.length > 0 && (
          <div className="space-y-6">
            {product.optionGroups.map((group) => {
              const selectedName = group.options.find(
                (option) => option.id === selectedOptions[group.id]
              )?.name;
              return (
                <div key={group.id} className="space-y-3">
                  <Label className="text-sm font-semibold text-muted-foreground">
                    {group.name}
                    {selectedName && (
                      <span className="normal-case tracking-normal text-foreground">
                        &nbsp;· {selectedName}
                      </span>
                    )}
                  </Label>
                  <RadioGroup
                    value={selectedOptions[group.id] || ""}
                    onValueChange={(value) => handleOptionChange(group.id, value)}
                  >
                    <div className="flex flex-wrap gap-2">
                      {group.options.map((option) => (
                        <div key={option.id}>
                          <RadioGroupItem
                            value={option.id}
                            id={option.id}
                            className="peer sr-only"
                          />
                          <Label
                            htmlFor={option.id}
                            className="flex h-10 min-w-12 cursor-pointer items-center justify-center rounded-md border border-input bg-card px-4 text-sm font-medium transition-[color,background-color,border-color,transform] duration-200 hover:border-foreground/40 active:scale-[0.97] peer-focus-visible:ring-4 peer-focus-visible:ring-primary/15 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary peer-data-[state=checked]:text-primary-foreground"
                          >
                            {option.name}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </RadioGroup>
                </div>
              );
            })}
          </div>
        )}

        <SingleVariantOrder
          productName={product.name}
          variant={selectedVariant ?? null}
          productFacetValues={product.facetValues}
        />

        {/* SKU */}
        {selectedVariant && (
          <p className="font-mono text-xs tracking-wide text-muted-foreground">
            {t.common.sku} {selectedVariant.sku}
          </p>
        )}
      </div>
    );
  }
}
