import { graphql } from "@/lib/api/graphql";

export const GetActiveOrderQuery = graphql(`
  query GetActiveOrder {
    activeOrder {
      id
      code
      state
      totalQuantity
      subTotal
      subTotalWithTax
      shipping
      shippingWithTax
      total
      totalWithTax
      taxSummary {
        description
        taxRate
        taxTotal
      }
      shippingLines {
        price
      }
      currencyCode
      couponCodes
      discounts {
        description
        amount
      }
      lines {
        id
        customFields {
          comment
        }
        productVariant {
          id
          name
          sku
          featuredAsset {
            id
            preview
          }
          product {
            id
            name
            slug
            featuredAsset {
              id
              preview
            }
          }
        }
        unitPrice
        quantity
        linePrice
      }
    }
  }
`);

/** Quick order: does a product exist whose slug is this catalogue code (A1034 → "a1034")? */
export const ProductByCodeQuery = graphql(`
  query ProductByCode($slug: String!) {
    product(slug: $slug) {
      slug
    }
  }
`);

/** The lines of a past order, to put them in the cart again. */
export const OrderAgainQuery = graphql(`
  query OrderAgain($code: String!) {
    orderByCode(code: $code) {
      id
      state
      lines {
        id
        quantity
        orderPlacedQuantity
        customFields {
          comment
        }
        productVariant {
          id
          sku
          product {
            id
            name
          }
        }
      }
    }
  }
`);
