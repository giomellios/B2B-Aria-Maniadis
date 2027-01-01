import Image from "next/image";
import { FragmentOf, readFragment } from "@/lib/api/graphql";
import { ProductCardFragment } from "@/features/catalog/services/fragments";
import { Price } from "@/components/shared/price";
import { Suspense, type ReactNode } from "react";
import { Link } from "@/lib/i18n/navigation";
import { Msg } from "@/lib/i18n/msg";
import { catalogueCode } from "@/features/catalog/utils/catalogue-code";
import { resolveVendureAssetUrl } from "@/lib/utils";

interface ProductCardProps {
  product: FragmentOf<typeof ProductCardFragment>;
  fallbackImageUrl?: string | null;
  /** First row of a grid: load eagerly, it is the largest image on screen (LCP). */
  priority?: boolean;
  /** Shown under the card, outside its link (a button must not be nested in one). */
  action?: ReactNode;
}

export function ProductCard({
  product: productProp,
  fallbackImageUrl,
  priority = false,
  action,
}: ProductCardProps) {
  const product = readFragment(ProductCardFragment, productProp);
  // The card stands for the whole product code (search groups by product), so show the catalogue
  // code (A1064), not the SKU or name of whichever variant the search happened to return.
  const code = catalogueCode(product.sku);
  const productImageUrl = resolveVendureAssetUrl(
    product.productAsset?.preview || product.productVariantAsset?.preview || fallbackImageUrl
  );

  const link = (
    <Link href={`/product/${product.slug}`} className="group block">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-white ring-1 ring-border">
        {productImageUrl ? (
          <Image
            src={productImageUrl}
            alt={product.productName}
            fill
            priority={priority}
            className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
        ) : (
          // No photograph yet: the catalogue code, as it is printed in the catalogue.
          <div className="flex h-full w-full flex-col justify-between bg-card p-4 transition-colors duration-300 group-hover:bg-accent">
            <span className="text-[clamp(1.75rem,3.2vw,2.5rem)] font-semibold leading-none tracking-[-0.02em]">
              {code}
            </span>
            <span className="text-sm text-muted-foreground">
              <Msg k="common.noImage" />
            </span>
          </div>
        )}
        {!product.inStock && (
          <span className="absolute left-0 top-3 bg-foreground px-2 py-1 text-sm font-medium text-background">
            <Msg k="catalog.outOfStock" />
          </span>
        )}
      </div>
      <div className="space-y-1.5 pt-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium tabular-nums text-muted-foreground">{code}</p>
          {product.inStock && (
            <span className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground">
              <span className="size-1.5 rounded-full bg-success" aria-hidden />
              <Msg k="catalog.inStock" />
            </span>
          )}
        </div>
        <h3 className="line-clamp-2 wrap-anywhere text-base font-medium leading-snug text-foreground">
          <span className="underline decoration-transparent decoration-2 underline-offset-4 transition-[text-decoration-color] duration-300 group-hover:decoration-gold">
            {product.productName}
          </span>
        </h3>
        <Suspense fallback={<div className="h-6 w-24 rounded bg-muted"></div>}>
          <p className="pt-1 text-base font-semibold tabular-nums text-foreground">
            {product.price.__typename === "PriceRange" ? (
              product.price.min !== product.price.max ? (
                <>
                  {/* Variants cost different amounts: show the lowest as "from €x" */}
                  <span className="font-normal">
                    <Msg k="catalog.from" />{" "}
                  </span>
                  <Price value={product.price.min} currencyCode={product.currencyCode} />
                </>
              ) : (
                <Price value={product.price.min} currencyCode={product.currencyCode} />
              )
            ) : product.price.__typename === "SinglePrice" ? (
              <Price value={product.price.value} currencyCode={product.currencyCode} />
            ) : null}{" "}
            <span className="whitespace-nowrap text-xs font-normal text-muted-foreground">
              <Msg k="common.exclVat" />
            </span>
          </p>
        </Suspense>
      </div>
    </Link>
  );
  if (!action) return link;

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      {link}
      {action}
    </div>
  );
}
