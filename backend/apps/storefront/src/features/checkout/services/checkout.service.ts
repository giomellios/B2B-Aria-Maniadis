import "server-only";
import { query } from "@/lib/api/client";
import { getAvailableCountriesCached } from "@/lib/queries/cached";
import { getPaymentMethodInstructions } from "@/lib/queries/payment-instructions";
import { getRequestLocale } from "@/lib/i18n/server";
import { GetCustomerAddressesQuery } from "@/features/account/server";
import {
  GetActiveOrderForCheckoutQuery,
  GetEligiblePaymentMethodsQuery,
  GetEligibleShippingMethodsQuery,
  GetOrderByCodeQuery,
} from "@/features/checkout/services/queries";

/** Everything the checkout page needs, fetched in parallel. */
export async function getCheckoutData({ isGuest }: { isGuest: boolean }) {
  const languageCode = await getRequestLocale();
  const [orderRes, addressesRes, countries, shippingMethodsRes, paymentMethodsRes, instructions] =
    await Promise.all([
      query(GetActiveOrderForCheckoutQuery, {}, { useAuthToken: true }),
      isGuest
        ? Promise.resolve({ data: { activeCustomer: null } })
        : query(GetCustomerAddressesQuery, {}, { useAuthToken: true }),
      getAvailableCountriesCached(languageCode),
      query(GetEligibleShippingMethodsQuery, {}, { useAuthToken: true }),
      query(GetEligiblePaymentMethodsQuery, {}, { useAuthToken: true }),
      getPaymentMethodInstructions(),
    ]);

  return {
    activeOrder: orderRes.data.activeOrder,
    addresses: addressesRes.data.activeCustomer?.addresses || [],
    countries,
    shippingMethods: shippingMethodsRes.data.eligibleShippingMethods || [],
    paymentMethods:
      paymentMethodsRes.data.eligiblePaymentMethods
        ?.filter((m) => m.isEligible)
        .map((m) => ({ ...m, paymentInstructions: instructions.get(m.id) ?? null })) || [],
  };
}

export async function getOrderByCode(code: string) {
  const { data } = await query(GetOrderByCodeQuery, { code }, { useAuthToken: true });
  return data.orderByCode;
}
