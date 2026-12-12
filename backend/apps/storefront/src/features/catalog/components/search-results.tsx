import { Suspense } from "react";
import { FacetFilters } from "@/features/catalog/components/facet-filters";
import { ProductGridSkeleton } from "@/features/catalog/components/product-grid-skeleton";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import { getLocale, getT } from "@/lib/i18n/server";
import {
  getSearchFilterOptions,
  searchProducts,
} from "@/features/catalog/services/catalog.service";
import { getAuthToken } from "@/lib/api/auth-token";

interface SearchResultsProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export async function SearchResults({ searchParams }: SearchResultsProps) {
  const [searchParamsResolved, locale, token] = await Promise.all([
    searchParams,
    getLocale(),
    getAuthToken(),
  ]);
  const searchTerm = (searchParamsResolved.q as string)?.trim();

  const productDataPromise = searchProducts(searchParamsResolved, locale, token);
  const filterOptionsPromise = getSearchFilterOptions(searchParamsResolved, locale, token);

  return (
    <div className="space-y-8">
      {!searchTerm ? (
        <p className="-mt-4 text-base text-muted-foreground">{(await getT()).catalog.browseHint}</p>
      ) : null}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr] lg:gap-10">
        {/* Filters sidebar: scrolls with the page (no scroll box of its own inside the page). */}
        <aside className="lg:self-start">
          <Suspense
            fallback={<div className="h-64 animate-pulse rounded-md bg-foreground/[0.04]" />}
          >
            <FacetFilters filterOptionsPromise={filterOptionsPromise} />
          </Suspense>
        </aside>

        {/* Product Grid */}
        <div className="space-y-6">
          <Suspense fallback={<ProductGridSkeleton />}>
            <ProductGrid
              productDataPromise={productDataPromise}
              searchParams={searchParamsResolved}
            />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
