"use client";

import { useState, useTransition } from "react";
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/design-system";
import { toast } from "sonner";
import { Spinner } from "@/design-system/icons";
import { useRouter } from "next/navigation";
import { AddressForm } from "@/components/shared/address-form";
import { saveAddress } from "@/features/account";
import { AddressPicker } from "@/features/checkout/components/address-picker";
import { useCheckout } from "@/features/checkout/hooks/use-checkout";
import { setOrderAddresses } from "@/features/checkout/services/checkout.actions";
import { useT } from "@/lib/i18n/provider";
import {
  findSavedAddress,
  isSameOrderAddress,
  isSavedAddressComplete,
  type AddressInput,
  type SavedAddress,
} from "@/lib/utils";

interface ShippingAddressStepProps {
  onComplete: () => void;
}

type AddressKind = "shipping" | "billing";

export default function ShippingAddressStep({ onComplete }: ShippingAddressStepProps) {
  const router = useRouter();
  const t = useT();
  const a = t.checkout.address;
  const { addresses, countries, order, isGuest } = useCheckout();

  // Coming back to this step shows the addresses already on the order.
  const [shippingId, setShippingId] = useState<string | null>(
    () =>
      (
        findSavedAddress(addresses, order.shippingAddress) ??
        addresses.find((address) => address.defaultShippingAddress)
      )?.id ?? null
  );
  const [sameForBilling, setSameForBilling] = useState(
    () =>
      !order.shippingAddress?.streetLine1 ||
      !order.billingAddress?.streetLine1 ||
      isSameOrderAddress(order.shippingAddress, order.billingAddress)
  );
  const [billingId, setBillingId] = useState<string | null>(() => {
    const onOrder = sameForBilling ? undefined : findSavedAddress(addresses, order.billingAddress);
    return (onOrder ?? addresses.find((address) => address.defaultBillingAddress))?.id ?? null;
  });
  // The address form: for which choice, and the saved address to complete (none = a new one).
  const [dialog, setDialog] = useState<{ kind: AddressKind; address?: SavedAddress } | null>(
    addresses.length === 0 && !isGuest ? { kind: "shipping" } : null
  );
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshing, startRefresh] = useTransition();

  const shippingAddress = addresses.find((address) => address.id === shippingId);
  const billingAddress = sameForBilling
    ? shippingAddress
    : addresses.find((address) => address.id === billingId);

  // The company the customer registered with: new addresses start with it.
  const customerCompany = order.customer?.customFields?.company?.trim() || "";
  const newAddressValues: Partial<AddressInput> = {
    fullName: order.customer ? `${order.customer.firstName} ${order.customer.lastName}`.trim() : "",
    company: customerCompany,
    phoneNumber: order.customer?.phoneNumber || "",
  };

  const toInput = (address: SavedAddress): AddressInput => ({
    fullName: address.fullName || "",
    company: address.company || customerCompany,
    streetLine1: address.streetLine1,
    streetLine2: address.streetLine2 || "",
    city: address.city || "",
    province: address.province || "",
    postalCode: address.postalCode || "",
    countryCode: address.country.code,
    phoneNumber: address.phoneNumber || "",
  });

  const submitAddresses = async (shipping: AddressInput, billing: AddressInput) => {
    setSubmitting(true);
    try {
      const result = await setOrderAddresses(shipping, billing);
      if (!result.success) {
        toast.error(t.checkout.errors.address, { description: result.error });
        return;
      }
      router.refresh();
      onComplete();
    } finally {
      setSubmitting(false);
    }
  };

  const handleContinue = async () => {
    if (!shippingAddress || !billingAddress) return;
    // Addresses saved before all fields were required: have them completed first.
    if (!isSavedAddressComplete(shippingAddress)) {
      setDialog({ kind: "shipping", address: shippingAddress });
      return;
    }
    if (!isSavedAddressComplete(billingAddress)) {
      setDialog({ kind: "billing", address: billingAddress });
      return;
    }
    await submitAddresses(toInput(shippingAddress), toInput(billingAddress));
  };

  const handleSaveAddress = async (data: AddressInput) => {
    if (!dialog) return;
    setSaving(true);
    try {
      const result = await saveAddress(data, dialog.address?.id);
      if (!result.success) {
        toast.error(a.saveError, { description: result.error });
        return;
      }
      if (dialog.kind === "billing") setBillingId(result.id);
      else setShippingId(result.id);
      setDialog(null);
      // The saved address arrives with the refreshed page; until then there is nothing to submit.
      startRefresh(() => router.refresh());
    } finally {
      setSaving(false);
    }
  };

  if (isGuest) {
    return (
      <AddressForm
        countries={countries}
        defaultValues={newAddressValues}
        onSubmit={(data) => submitAddresses(data, data)}
        isSubmitting={submitting}
        submitLabel={t.common.continue}
      />
    );
  }

  const dialogTitle = dialog?.address
    ? a.completeTitle
    : dialog?.kind === "shipping" && addresses.length === 0
      ? a.addShipping
      : a.addNew;
  const dialogText = dialog?.address
    ? a.completeText
    : dialog?.kind === "billing"
      ? a.addBillingText
      : addresses.length === 0
        ? a.addShippingText
        : a.addNewText;

  return (
    <div className="space-y-6">
      <AddressPicker
        name="shipping"
        title={addresses.length > 0 ? a.selectSaved : a.addShipping}
        addresses={addresses}
        selectedId={shippingId}
        onSelect={setShippingId}
        onAddNew={() => setDialog({ kind: "shipping" })}
        onComplete={(address) => setDialog({ kind: "shipping", address })}
      />

      <div className="flex items-center space-x-2">
        <Checkbox
          id="same-billing"
          checked={sameForBilling}
          onCheckedChange={(checked) => setSameForBilling(checked === true)}
        />
        <label
          htmlFor="same-billing"
          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
        >
          {a.sameForBilling}
        </label>
      </div>

      {!sameForBilling && (
        <AddressPicker
          name="billing"
          title={a.selectBilling}
          addresses={addresses}
          selectedId={billingId}
          onSelect={setBillingId}
          onAddNew={() => setDialog({ kind: "billing" })}
          onComplete={(address) => setDialog({ kind: "billing", address })}
        />
      )}

      <Button
        onClick={handleContinue}
        disabled={!shippingAddress || !billingAddress || submitting || refreshing}
        className="w-full"
      >
        {(submitting || refreshing) && <Spinner className="mr-2 h-4 w-4 animate-spin" />}
        {t.common.continue}
      </Button>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{dialogTitle}</DialogTitle>
            <DialogDescription>{dialogText}</DialogDescription>
          </DialogHeader>
          <AddressForm
            countries={countries}
            address={dialog?.address}
            defaultValues={newAddressValues}
            onSubmit={handleSaveAddress}
            onCancel={() => setDialog(null)}
            isSubmitting={saving}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
