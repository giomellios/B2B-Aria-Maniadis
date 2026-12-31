import "server-only";
import { ForbiddenError, mutate, query } from "@/lib/api/client";
import { GetAvailableCountriesQuery } from "@/lib/queries/shared-queries";
import {
  GetCustomerAddressesQuery,
  GetCustomerOrdersQuery,
  GetLastOrderQuery,
  GetOrderDetailQuery,
} from "@/features/account/services/queries";
import { UpdateCustomerEmailAddressMutation } from "@/features/account/services/mutations";

/** Saved addresses plus the country list for the address form. */
export async function getAddressBook() {
  const [addressesResult, countriesResult] = await Promise.all([
    query(GetCustomerAddressesQuery, {}, { useAuthToken: true }),
    query(GetAvailableCountriesQuery, {}),
  ]);

  return {
    addresses: addressesResult.data.activeCustomer?.addresses || [],
    countries: countriesResult.data.availableCountries || [],
  };
}

/** Placed orders (everything except the open cart), newest first, or null when signed out. */
export async function getCustomerOrders({ take, skip }: { take: number; skip: number }) {
  const { data } = await query(
    GetCustomerOrdersQuery,
    {
      options: {
        take,
        skip,
        sort: { createdAt: "DESC" },
        filter: {
          state: {
            notEq: "AddingItems",
          },
        },
      },
    },
    { useAuthToken: true }
  );
  return data.activeCustomer;
}

/** The last order the signed-in customer placed, or null when there is none. Never cached. */
export async function getLastOrder() {
  const { data } = await query(GetLastOrderQuery, {}, { useAuthToken: true });
  return data.activeCustomer?.orders.items[0] ?? null;
}

export async function getOrderDetail(code: string) {
  try {
    const { data } = await query(GetOrderDetailQuery, { code }, { useAuthToken: true, fetch: {} });
    return data.orderByCode;
  } catch (error) {
    // Unknown code or someone else's order: Vendure answers FORBIDDEN to both, so that order
    // codes can't be guessed.
    if (error instanceof ForbiddenError) return null;
    throw error;
  }
}

/** Confirms an email change with the token from the verification email. */
export async function confirmEmailAddressChange(token: string) {
  const result = await mutate(
    UpdateCustomerEmailAddressMutation,
    { token },
    { useAuthToken: true }
  );
  return result.data.updateCustomerEmailAddress;
}
