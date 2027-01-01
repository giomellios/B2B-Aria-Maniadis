import "server-only";
import { query } from "@/lib/api/client";
import { graphql } from "@/lib/api/graphql";

const GetPaymentMethodInstructionsQuery = graphql(`
  query GetPaymentMethodInstructions {
    eligiblePaymentMethods {
      id
      paymentInstructions
    }
  }
`);

const GetOrderPaymentInstructionsQuery = graphql(`
  query GetOrderPaymentInstructions($code: String!) {
    orderByCode(code: $code) {
      id
      paymentInstructions {
        text
        reference
      }
    }
  }
`);

/*
 * Separate from the checkout and order queries, and never throwing: if the instructions can't be
 * loaded (e.g. the storefront was deployed a few minutes before the server that adds these fields),
 * the customer must still be able to order and to open their orders.
 */

/** How to pay with each payment method, by method id. Methods without instructions are left out. */
export async function getPaymentMethodInstructions(): Promise<Map<string, string>> {
  try {
    const { data } = await query(GetPaymentMethodInstructionsQuery, {}, { useAuthToken: true });
    return new Map(
      data.eligiblePaymentMethods.flatMap(({ id, paymentInstructions }) =>
        paymentInstructions ? [[id, paymentInstructions] as const] : []
      )
    );
  } catch (error) {
    console.error("Payment method instructions could not be loaded:", error);
    return new Map();
  }
}

/** How to pay for a placed order, or null when it is paid or there is nothing to show. */
export async function getOrderPaymentInstructions(code: string) {
  try {
    const { data } = await query(
      GetOrderPaymentInstructionsQuery,
      { code },
      { useAuthToken: true, fetch: {} }
    );
    return data.orderByCode?.paymentInstructions ?? null;
  } catch (error) {
    console.error("Order payment instructions could not be loaded:", error);
    return null;
  }
}
