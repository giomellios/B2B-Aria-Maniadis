import { LogicalOperator } from "@vendure/common/lib/generated-types";
import { RequestContext } from "@vendure/core";
import { SearchIndexItem } from "@vendure/core/dist/plugin/default-search-plugin/entities/search-index-item.entity";
// The default search plugin's SearchInput: the generated type plus `inStock`.
import { SearchInput as DefaultSearchInput } from "@vendure/core/dist/plugin/default-search-plugin/types";
import { Brackets, SelectQueryBuilder } from "typeorm";
import {
  applyLanguageConstraints,
  createPlaceholderFromId,
} from "@vendure/core/dist/plugin/default-search-plugin/search-strategy/search-strategy-utils";
import { normalizeCode, normalizedCodeSql, normalizedTextSql, normalizeText } from "./search-text";

type PriceRangeInput = { min?: number | null; max?: number | null } | null;

/** Plus the price ranges added to the Shop API by B2BSearchPlugin. */
type SearchInput = DefaultSearchInput & {
  priceRange?: PriceRangeInput;
  priceRangeWithTax?: PriceRangeInput;
};

// Use require() to get the base class so TypeScript does not enforce the
// 'private' access modifier on applyTermAndFilters, allowing us to override it.
/* eslint-disable @typescript-eslint/no-require-imports -- intentional, see above */
const {
  PostgresSearchStrategy,
} = require("@vendure/core/dist/plugin/default-search-plugin/search-strategy/postgres-search-strategy");
/* eslint-enable @typescript-eslint/no-require-imports */

/**
 * NOTE: applyTermAndFilters below mirrors the private method of the same name in
 * @vendure/core 3.7.4 (dist/plugin/default-search-plugin/search-strategy/postgres-search-strategy.js).
 * Re-diff it against the new version on every Vendure upgrade.
 *
 * Extends Vendure's default PostgresSearchStrategy to also match partial SKU
 * fragments. The default strategy uses PostgreSQL full-text search
 * (to_tsvector / to_tsquery) which tokenises e.g. "A1034" as a single token,
 * preventing suffix/contains matches. Typing "1034" now finds SKU "A1034".
 *
 * The term and the searched columns are normalised the same way (search-text.ts),
 * so accents, dialytika and final ς don't matter. The SKU comparisons also treat
 * Greek letters that look Latin as Latin: "Α1034" with a Greek Α finds "A1034".
 *
 * Also applies the optional `priceRange` (net) and `priceRangeWithTax` filters
 * (B2BSearchPlugin), on the variant price, so a grouped product matches if any
 * variant is in range.
 *
 * All other behaviour (facets, collections, stock, pagination, sorting) is
 * identical to the parent.
 */
export class B2BPostgresSearchStrategy extends PostgresSearchStrategy {
  // Redeclare to use in our override (parent's copy is private).
  private readonly minTermLength = 2;

  /**
   * Full reimplementation of the parent's private applyTermAndFilters, with the
   * term matching and price filters described above.
   */
  applyTermAndFilters(
    ctx: RequestContext,
    qb: SelectQueryBuilder<SearchIndexItem>,
    input: SearchInput,
    forceGroup = false
  ): SelectQueryBuilder<SearchIndexItem> {
    const {
      term,
      facetValueFilters,
      facetValueIds,
      facetValueOperator,
      collectionId,
      collectionSlug,
      collectionIds,
      collectionSlugs,
    } = input;

    // Build a prefix-match tsquery: "A 1034" → "'A':* & '1034':*"
    // Characters with meaning in tsquery syntax are stripped (same sanitising as Vendure ≥ 3.6.2).
    const termLogicalAnd = term
      ? term
          .trim()
          .replace(/['":\\!|&()]/g, " ")
          .split(/\s+/g)
          .filter((t: string) => t.length > 0)
          .map((t: string) => `'${t}':*`)
          .join(" & ")
      : "";

    qb.where("1 = 1");

    if (term && term.length > this.minTermLength) {
      const minIfGrouped = (col: string) =>
        input.groupByProduct || forceGroup ? `MIN(${col})` : col;

      const rank = (vector: string, query: string) =>
        `ts_rank_cd(to_tsvector(${vector}), to_tsquery(:${query}))`;
      const matches = (vector: string, query: string) =>
        `to_tsvector(${vector}) @@ to_tsquery(:${query})`;

      qb.addSelect(
        `(${rank(normalizedCodeSql(minIfGrouped("si.sku")), "codeTerm")} * 10 +
                 ${rank(normalizedTextSql(minIfGrouped("si.productName")), "term")} * 2 +
                 ${rank(normalizedTextSql(minIfGrouped("si.productVariantName")), "term")} * 1.5 +
                 ${rank(normalizedTextSql(minIfGrouped("si.description")), "term")} * 1)`,
        "score"
      )
        .andWhere(
          new Brackets((qb1) => {
            qb1
              .where(matches(normalizedCodeSql("si.sku"), "codeTerm"))
              .orWhere(matches(normalizedTextSql("si.productName"), "term"))
              .orWhere(matches(normalizedTextSql("si.productVariantName"), "term"))
              .orWhere(matches(normalizedTextSql("si.description"), "term"))
              // B2B: partial SKU matching — "1034" finds "A1034"
              .orWhere(`strpos(${normalizedCodeSql("si.sku")}, :skuFragment) > 0`);
          })
        )
        .setParameters({
          term: normalizeText(termLogicalAnd),
          codeTerm: normalizeCode(termLogicalAnd),
          skuFragment: normalizeCode(term.trim()),
        });
    }

    if (input.inStock != null) {
      if (input.groupByProduct) {
        qb.andWhere("si.productInStock = :inStock", { inStock: input.inStock });
      } else {
        qb.andWhere("si.inStock = :inStock", { inStock: input.inStock });
      }
    }

    // B2B: price range filters (minor units), net and tax included
    const { priceRange, priceRangeWithTax } = input;
    if (priceRange?.min != null) {
      qb.andWhere("si.price >= :priceMin", { priceMin: priceRange.min });
    }
    if (priceRange?.max != null) {
      qb.andWhere("si.price <= :priceMax", { priceMax: priceRange.max });
    }
    if (priceRangeWithTax?.min != null) {
      qb.andWhere("si.priceWithTax >= :priceWithTaxMin", {
        priceWithTaxMin: priceRangeWithTax.min,
      });
    }
    if (priceRangeWithTax?.max != null) {
      qb.andWhere("si.priceWithTax <= :priceWithTaxMax", {
        priceWithTaxMax: priceRangeWithTax.max,
      });
    }

    if (facetValueIds?.length) {
      qb.andWhere(
        new Brackets((qb1) => {
          for (const id of facetValueIds) {
            const placeholder = createPlaceholderFromId(id);
            const clause = `:${placeholder}::varchar = ANY (string_to_array(si.facetValueIds, ','))`;
            const params = { [placeholder]: id };
            if (facetValueOperator === LogicalOperator.AND) {
              qb1.andWhere(clause, params);
            } else {
              qb1.orWhere(clause, params);
            }
          }
        })
      );
    }

    if (facetValueFilters?.length) {
      qb.andWhere(
        new Brackets((qb1) => {
          for (const facetValueFilter of facetValueFilters) {
            qb1.andWhere(
              new Brackets((qb2) => {
                if (facetValueFilter.and && facetValueFilter.or?.length) {
                  throw new Error("error.facetfilterinput-invalid-input");
                }
                if (facetValueFilter.and) {
                  const placeholder = createPlaceholderFromId(facetValueFilter.and);
                  qb2.where(
                    `:${placeholder}::varchar = ANY (string_to_array(si.facetValueIds, ','))`,
                    { [placeholder]: facetValueFilter.and }
                  );
                }
                if (facetValueFilter.or?.length) {
                  for (const id of facetValueFilter.or) {
                    const placeholder = createPlaceholderFromId(id);
                    qb2.orWhere(
                      `:${placeholder}::varchar = ANY (string_to_array(si.facetValueIds, ','))`,
                      { [placeholder]: id }
                    );
                  }
                }
              })
            );
          }
        })
      );
    }

    if (collectionId) {
      qb.andWhere(":collectionId::varchar = ANY (string_to_array(si.collectionIds, ','))", {
        collectionId,
      });
    }

    if (collectionSlug) {
      qb.andWhere(":collectionSlug::varchar = ANY (string_to_array(si.collectionSlugs, ','))", {
        collectionSlug,
      });
    }

    // Added in Vendure 3.6: multi-collection filters
    if (collectionIds?.length) {
      qb.andWhere(
        new Brackets((qb1) => {
          for (const id of Array.from(new Set(collectionIds as string[]))) {
            const placeholder = createPlaceholderFromId(id);
            qb1.orWhere(`:${placeholder}::varchar = ANY (string_to_array(si.collectionIds, ','))`, {
              [placeholder]: id,
            });
          }
        })
      );
    }

    if (collectionSlugs?.length) {
      qb.andWhere(
        new Brackets((qb1) => {
          for (const slug of Array.from(new Set(collectionSlugs as string[]))) {
            const placeholder = createPlaceholderFromId(slug);
            qb1.orWhere(
              `:${placeholder}::varchar = ANY (string_to_array(si.collectionSlugs, ','))`,
              {
                [placeholder]: slug,
              }
            );
          }
        })
      );
    }

    qb.andWhere("si.channelId = :channelId", { channelId: ctx.channelId });
    applyLanguageConstraints(qb, ctx.languageCode, ctx.channel.defaultLanguageCode);

    // Added in Vendure 3.6: optional per-currency index (DefaultSearchPlugin indexCurrencyCode)
    // `options` is private on the parent class, hence the cast.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((this as any).options?.indexCurrencyCode) {
      qb.andWhere("si.currencyCode = :currencyCode", { currencyCode: ctx.currencyCode });
    }

    if (input.groupByProduct === true) {
      qb.groupBy("si.productId");
    }

    return qb;
  }
}
