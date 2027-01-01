"use server";

import { mutate } from "@/lib/api/client";
import {
  CreateCustomerAddressMutation,
  UpdateCustomerAddressMutation,
  DeleteCustomerAddressMutation,
} from "@/features/account/services/mutations";
import { getRequestT } from "@/lib/i18n/server";
import { isAddressInputComplete, normalizeAddressInput, type AddressInput } from "@/lib/utils";
import { revalidatePath } from "next/cache";

export type SaveAddressResult = { success: true; id: string } | { success: false; error: string };

/** Creates an address, or updates the one with the given id. Refuses incomplete addresses. */
export async function saveAddress(address: AddressInput, id?: string): Promise<SaveAddressResult> {
  const t = await getRequestT();
  const input = normalizeAddressInput(address);
  if (!isAddressInputComplete(input)) {
    return { success: false, error: t.address.incomplete };
  }

  let savedId: string;
  try {
    if (id) {
      const { data } = await mutate(
        UpdateCustomerAddressMutation,
        { input: { ...input, id } },
        { useAuthToken: true }
      );
      savedId = data.updateCustomerAddress.id;
    } else {
      const { data } = await mutate(
        CreateCustomerAddressMutation,
        { input },
        { useAuthToken: true }
      );
      savedId = data.createCustomerAddress.id;
    }
  } catch (error) {
    console.error("saveAddress failed:", error);
    return { success: false, error: t.checkout.errors.tryAgain };
  }

  revalidatePath("/[locale]/account/addresses", "page");
  revalidatePath("/[locale]/checkout", "page");
  return { success: true, id: savedId };
}

export async function deleteAddress(id: string) {
  const result = await mutate(DeleteCustomerAddressMutation, { id }, { useAuthToken: true });

  if (!result.data.deleteCustomerAddress.success) {
    throw new Error("Failed to delete address");
  }

  revalidatePath("/[locale]/account/addresses", "page");
  return result.data.deleteCustomerAddress;
}

export async function setDefaultShippingAddress(id: string) {
  const result = await mutate(
    UpdateCustomerAddressMutation,
    {
      input: {
        id,
        defaultShippingAddress: true,
      },
    },
    { useAuthToken: true }
  );

  if (!result.data.updateCustomerAddress) {
    throw new Error("Failed to set default shipping address");
  }

  revalidatePath("/[locale]/account/addresses", "page");
  return result.data.updateCustomerAddress;
}

export async function setDefaultBillingAddress(id: string) {
  const result = await mutate(
    UpdateCustomerAddressMutation,
    {
      input: {
        id,
        defaultBillingAddress: true,
      },
    },
    { useAuthToken: true }
  );

  if (!result.data.updateCustomerAddress) {
    throw new Error("Failed to set default billing address");
  }

  revalidatePath("/[locale]/account/addresses", "page");
  return result.data.updateCustomerAddress;
}
