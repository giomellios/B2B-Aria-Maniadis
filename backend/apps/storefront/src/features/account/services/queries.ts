import { graphql } from "@/lib/api/graphql";

export const GetCustomerAddressesQuery = graphql(`
  query GetCustomerAddresses {
    activeCustomer {
      id
      addresses {
        id
        fullName
        company
        streetLine1
        streetLine2
        city
        province
        postalCode
        country {
          id
          code
          name
        }
        phoneNumber
        defaultShippingAddress
        defaultBillingAddress
      }
    }
  }
`);

export const GetCustomerOrdersQuery = graphql(`
  query GetCustomerOrders($options: OrderListOptions) {
    activeCustomer {
      id
      orders(options: $options) {
        totalItems
        items {
          id
          code
          state
          totalWithTax
          currencyCode
          tracking {
            trackingNumber
            carrier
            url
            urlIncludesNumber
          }
          createdAt
          orderPlacedAt
          updatedAt
          lines {
            id
            customFields {
              comment
            }
            quantity
            productVariant {
              id
              name
              featuredAsset {
                id
                preview
              }
              product {
                id
                name
                featuredAsset {
                  id
                  preview
                }
              }
            }
          }
        }
      }
    }
  }
`);

/** The customer's most recently placed order, for the home page. */
export const GetLastOrderQuery = graphql(`
  query GetLastOrder {
    activeCustomer {
      id
      orders(
        options: {
          take: 1
          sort: { orderPlacedAt: DESC }
          filter: { orderPlacedAt: { isNull: false } }
        }
      ) {
        items {
          id
          code
          state
          orderPlacedAt
          totalQuantity
          totalWithTax
          currencyCode
          lines {
            id
            quantity
            customFields {
              comment
            }
            productVariant {
              id
            }
          }
        }
      }
    }
  }
`);

export const GetOrderDetailQuery = graphql(`
  query GetOrderDetail($code: String!) {
    orderByCode(code: $code) {
      id
      code
      state
      customFields {
        carrierDetails
      }
      tracking {
        trackingNumber
        carrier
        url
        urlIncludesNumber
      }
      active
      createdAt
      orderPlacedAt
      updatedAt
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
      currencyCode
      customer {
        id
        firstName
        lastName
        emailAddress
      }
      shippingAddress {
        fullName
        company
        streetLine1
        streetLine2
        city
        province
        postalCode
        country
        phoneNumber
      }
      billingAddress {
        fullName
        company
        streetLine1
        streetLine2
        city
        province
        postalCode
        country
        phoneNumber
      }
      shippingLines {
        shippingMethod {
          id
          name
          description
        }
        price
      }
      payments {
        id
        method
        amount
        state
        transactionId
        createdAt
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
          options {
            id
            name
          }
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
      discounts {
        description
        amount
      }
    }
  }
`);
