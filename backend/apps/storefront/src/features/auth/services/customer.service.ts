import "server-only";
import { query } from "@/lib/api/client";
import { GetActiveCustomerQuery } from "@/features/auth/services/queries";
import { cache } from "react";
import { graphql, readFragment } from "@/lib/api/graphql";
import { ActiveCustomerFragment } from "@/features/auth/services/fragments";
import { getAuthToken } from "@/lib/api/auth-token";
import { localeRedirect } from "@/lib/i18n/redirect";
import { isConnectionError } from "@/lib/queries/cached";

const GetActiveCustomerCustomFieldsQuery = graphql(`
  query GetActiveCustomerCustomFields {
    activeCustomer {
      customFields {
        vatNumber
        company
      }
    }
  }
`);

type CustomerCustomFields = {
  vatNumber: string;
  company: string;
};

/**
 * The signed-in customer, or null. Null too while Vendure can't be reached (e.g. Render waking up),
 * so the page shell (header, home) still renders instead of the whole page failing.
 */
export const getActiveCustomer = cache(async () => {
  const token = await getAuthToken();
  // No session cookie, nobody signed in: visitors don't wait for Vendure to say so.
  if (!token) return null;
  try {
    const result = await query(GetActiveCustomerQuery, undefined, {
      token,
    });
    return readFragment(ActiveCustomerFragment, result.data.activeCustomer);
  } catch (error) {
    if (isConnectionError(error)) {
      console.warn("Vendure API not reachable — treating visitor as signed out");
      return null;
    }
    throw error;
  }
});

/**
 * The signed-in customer, or a redirect to sign-in that comes back to `returnTo` (a path without
 * the locale) afterwards. Pages that show products or prices call this before loading them.
 */
export async function requireActiveCustomer(returnTo: string) {
  const customer = await getActiveCustomer();
  if (!customer) {
    return localeRedirect(`/sign-in?redirectTo=${encodeURIComponent(returnTo)}`);
  }
  return customer;
}

export const getActiveCustomerCustomFields = cache(async (): Promise<CustomerCustomFields> => {
  const token = await getAuthToken();
  const result = await query(GetActiveCustomerCustomFieldsQuery, undefined, { token });
  const customFields = result.data.activeCustomer?.customFields;
  return {
    vatNumber: customFields?.vatNumber ?? "",
    company: customFields?.company ?? "",
  };
});
