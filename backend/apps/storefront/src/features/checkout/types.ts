import { ResultOf } from "@/lib/api/graphql";
import type { SavedAddress } from "@/lib/utils";
import { GetActiveOrderForCheckoutQuery } from "@/features/checkout/services/queries";

export type CheckoutOrder = NonNullable<
  ResultOf<typeof GetActiveOrderForCheckoutQuery>["activeOrder"]
>;
export type OrderLine = CheckoutOrder["lines"][number];
export type ShippingAddress = CheckoutOrder["shippingAddress"];
export type BillingAddress = CheckoutOrder["billingAddress"];

export interface Country {
  id: string;
  code: string;
  name: string;
}

export interface ShippingMethod {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  price: number;
  customFields?: { requiresCarrierDetails?: boolean | null } | null;
}

export interface PaymentMethod {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  isEligible: boolean;
  eligibilityMessage?: string | null;
  paymentInstructions?: string | null;
}

export interface CheckoutContextType {
  order: CheckoutOrder;
  addresses: SavedAddress[];
  countries: Country[];
  shippingMethods: ShippingMethod[];
  paymentMethods: PaymentMethod[];
  selectedPaymentMethodCode: string | null;
  setSelectedPaymentMethodCode: (code: string | null) => void;
  isGuest: boolean;
}
