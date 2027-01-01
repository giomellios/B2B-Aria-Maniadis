import gql from "graphql-tag";

export const shopApiExtensions = gql`
  "Where the customer can follow their shipment."
  type OrderTracking {
    "The shipment's tracking number (entered by the shop)."
    trackingNumber: String!
    "The shipping method's name, e.g. SPEEDEX."
    carrier: String
    "The carrier's tracking page, if the shop set one for this shipping method."
    url: String
    "True when url already opens this shipment; otherwise the customer types the number there."
    urlIncludesNumber: Boolean!
  }

  "How the customer pays for an order that is not paid yet."
  type OrderPaymentInstructions {
    "The shop's text, e.g. bank, account holder and IBAN. May have several lines."
    text: String!
    "What the customer writes as the payment reference: the order's code."
    reference: String!
  }

  extend type Order {
    "Tracking for this order, once the shop has added a tracking number."
    tracking: OrderTracking
    "How to pay, e.g. the shop's bank account. Null once the payment is settled or cancelled."
    paymentInstructions: OrderPaymentInstructions
  }

  extend type PaymentMethodQuote {
    "How to pay with this method, e.g. the shop's bank account. Null when the shop wrote none."
    paymentInstructions: String
  }
`;
