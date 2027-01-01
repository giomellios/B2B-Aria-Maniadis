"use server";

import { mutate, query } from "@/lib/api/client";
import {
  SetOrderShippingAddressMutation,
  SetOrderBillingAddressMutation,
  SetOrderShippingMethodMutation,
  AddPaymentToOrderMutation,
  TransitionOrderToStateMutation,
  SetCustomerForOrderMutation,
  SetOrderCarrierDetailsMutation,
} from "@/features/checkout/services/mutations";
import { GetActiveOrderStateQuery } from "@/features/checkout/services/queries";
import { revalidatePath, updateTag } from "next/cache";
import { localeRedirect } from "@/lib/i18n/redirect";
import { getRequestT } from "@/lib/i18n/server";
import {
  isAddressInputComplete,
  isOrderAddressComplete,
  normalizeAddressInput,
  type AddressInput,
} from "@/lib/utils";

export type CheckoutActionResult = { success: true } | { success: false; error: string };

/**
 * An order is only editable in AddingItems. A failed payment attempt leaves it in ArrangingPayment,
 * which would block every later change (address, delivery) and every retry, so move it back first.
 */
async function reopenOrderForChanges() {
  const { data } = await query(GetActiveOrderStateQuery, {}, { useAuthToken: true });
  if (data.activeOrder?.state === "ArrangingPayment") {
    await mutate(TransitionOrderToStateMutation, { state: "AddingItems" }, { useAuthToken: true });
  }
}

/**
 * Sets the delivery and the billing address of the order (pass the same one twice when they don't
 * differ). Both are checked here too, because the browser's check can be bypassed.
 */
export async function setOrderAddresses(
  shippingAddress: AddressInput,
  billingAddress: AddressInput
): Promise<CheckoutActionResult> {
  const t = await getRequestT();
  const shippingInput = normalizeAddressInput(shippingAddress);
  const billingInput = normalizeAddressInput(billingAddress);
  if (!isAddressInputComplete(shippingInput) || !isAddressInputComplete(billingInput)) {
    return { success: false, error: t.address.incomplete };
  }

  try {
    await reopenOrderForChanges();
    const shippingResult = await mutate(
      SetOrderShippingAddressMutation,
      { input: shippingInput },
      { useAuthToken: true }
    );
    const shipping = shippingResult.data.setOrderShippingAddress;
    if (shipping.__typename !== "Order") {
      return {
        success: false,
        error: "message" in shipping ? shipping.message : t.checkout.errors.address,
      };
    }

    const billingResult = await mutate(
      SetOrderBillingAddressMutation,
      { input: billingInput },
      { useAuthToken: true }
    );
    const billing = billingResult.data.setOrderBillingAddress;
    if (billing.__typename !== "Order") {
      return {
        success: false,
        error: "message" in billing ? billing.message : t.checkout.errors.billingAddress,
      };
    }
  } catch (error) {
    console.error("setOrderAddresses failed:", error);
    return { success: false, error: t.checkout.errors.tryAgain };
  }

  revalidatePath("/[locale]/checkout", "page");
  return { success: true };
}

/**
 * Sets the delivery method. `carrierDetails` is the customer's own transport company for methods
 * that ask for one (ShippingMethod.customFields.requiresCarrierDetails); null clears it.
 */
export async function setShippingMethod(
  shippingMethodId: string,
  carrierDetails: string | null
): Promise<CheckoutActionResult> {
  const t = await getRequestT();
  try {
    await reopenOrderForChanges();
    const details = await mutate(
      SetOrderCarrierDetailsMutation,
      { carrierDetails: carrierDetails?.trim() || null },
      { useAuthToken: true }
    );
    const detailsResult = details.data.setOrderCustomFields;
    if (detailsResult.__typename !== "Order") {
      return {
        success: false,
        error: "message" in detailsResult ? detailsResult.message : t.checkout.errors.delivery,
      };
    }

    const result = await mutate(
      SetOrderShippingMethodMutation,
      { shippingMethodId: [shippingMethodId] },
      { useAuthToken: true }
    );
    const shipping = result.data.setOrderShippingMethod;
    if (shipping.__typename !== "Order") {
      return {
        success: false,
        error: "message" in shipping ? shipping.message : t.checkout.errors.delivery,
      };
    }
  } catch (error) {
    console.error("setShippingMethod failed:", error);
    return { success: false, error: t.checkout.errors.delivery };
  }

  revalidatePath("/[locale]/checkout", "page");
  return { success: true };
}

/**
 * Moves the order to ArrangingPayment (unless a previous attempt already did) and adds the payment.
 * Redirects to the confirmation page on success. On failure the order goes back to AddingItems, so
 * the customer can change something and try again, and the reason is returned for the UI.
 */
export async function placeOrder(paymentMethodCode: string): Promise<CheckoutActionResult> {
  const t = await getRequestT();
  let orderCode: string;
  try {
    const { data } = await query(GetActiveOrderStateQuery, {}, { useAuthToken: true });
    if (
      !isOrderAddressComplete(data.activeOrder?.shippingAddress) ||
      !isOrderAddressComplete(data.activeOrder?.billingAddress)
    ) {
      return { success: false, error: t.checkout.errors.incompleteAddress };
    }
    if (data.activeOrder?.state !== "ArrangingPayment") {
      const transition = await mutate(
        TransitionOrderToStateMutation,
        { state: "ArrangingPayment" },
        { useAuthToken: true }
      );
      const transitionResult = transition.data.transitionOrderToState;
      if (transitionResult?.__typename === "OrderStateTransitionError") {
        return {
          success: false,
          error: transitionResult.transitionError || transitionResult.message,
        };
      }
    }

    const result = await mutate(
      AddPaymentToOrderMutation,
      { input: { method: paymentMethodCode, metadata: {} } },
      { useAuthToken: true }
    );
    const payment = result.data.addPaymentToOrder;
    if (payment.__typename !== "Order") {
      await mutate(
        TransitionOrderToStateMutation,
        { state: "AddingItems" },
        { useAuthToken: true }
      );
      revalidatePath("/[locale]/checkout", "page");
      const reason =
        "paymentErrorMessage" in payment && payment.paymentErrorMessage
          ? payment.paymentErrorMessage
          : payment.message;
      return { success: false, error: reason || t.checkout.errors.placeOrder };
    }
    orderCode = payment.code;
  } catch (error) {
    console.error("placeOrder failed:", error);
    return { success: false, error: t.checkout.errors.tryAgain };
  }

  // Update the cart tag to immediately invalidate cached cart data
  updateTag("cart");
  updateTag("active-order");

  await localeRedirect(`/order-confirmation/${orderCode}`);
  return { success: true };
}

interface GuestCustomerInput {
  emailAddress: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
}

export type SetCustomerForOrderResult =
  | { success: true }
  | { success: false; errorCode: "EMAIL_CONFLICT"; message: string }
  | { success: false; errorCode: "GUEST_CHECKOUT_DISABLED"; message: string }
  | { success: false; errorCode: "NO_ACTIVE_ORDER"; message: string }
  | { success: false; errorCode: "UNKNOWN"; message: string };

export async function setCustomerForOrder(
  input: GuestCustomerInput
): Promise<SetCustomerForOrderResult> {
  const result = await mutate(SetCustomerForOrderMutation, { input }, { useAuthToken: true });

  const response = result.data.setCustomerForOrder;

  switch (response.__typename) {
    case "Order":
      revalidatePath("/[locale]/checkout", "page");
      return { success: true };
    case "AlreadyLoggedInError":
      return { success: true };
    case "EmailAddressConflictError":
      return { success: false, errorCode: "EMAIL_CONFLICT", message: response.message };
    case "GuestCheckoutError":
      return { success: false, errorCode: "GUEST_CHECKOUT_DISABLED", message: response.message };
    case "NoActiveOrderError":
      return { success: false, errorCode: "NO_ACTIVE_ORDER", message: response.message };
    default:
      return {
        success: false,
        errorCode: "UNKNOWN",
        message: (await getRequestT()).common.unknownError,
      };
  }
}
