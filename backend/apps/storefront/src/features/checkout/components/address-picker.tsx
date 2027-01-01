"use client";

import { Button, Card, Label, RadioGroup, RadioGroupItem } from "@/design-system";
import { AlertCircle, Plus } from "@/design-system/icons";
import { useT } from "@/lib/i18n/provider";
import { formatCityLine, isSavedAddressComplete, type SavedAddress } from "@/lib/utils";

interface AddressPickerProps {
  /** Prefix for the radio ids: the delivery and billing pickers can be on screen together. */
  name: string;
  title: string;
  addresses: SavedAddress[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddNew: () => void;
  onComplete: (address: SavedAddress) => void;
}

/** The customer's saved addresses as radio cards, with a way to add one or complete an old one. */
export function AddressPicker({
  name,
  title,
  addresses,
  selectedId,
  onSelect,
  onAddNew,
  onComplete,
}: AddressPickerProps) {
  const t = useT().checkout.address;

  return (
    <div className="space-y-4">
      <h3 className="font-semibold">{title}</h3>

      {addresses.length > 0 && (
        <RadioGroup value={selectedId ?? ""} onValueChange={onSelect} aria-label={title}>
          {addresses.map((address) => {
            const id = `${name}-${address.id}`;
            return (
              <div key={address.id} className="flex min-w-0 items-start space-x-3">
                <RadioGroupItem value={address.id} id={id} className="mt-1" />
                <div className="min-w-0 flex-1">
                  <Label htmlFor={id} className="block cursor-pointer">
                    <Card className="min-w-0 p-4">
                      <div className="space-y-0 leading-tight wrap-anywhere">
                        <p className="font-medium">{address.fullName}</p>
                        {address.company && (
                          <p className="text-sm text-muted-foreground">{address.company}</p>
                        )}
                        <p className="text-sm text-muted-foreground">
                          {address.streetLine1}
                          {address.streetLine2 && `, ${address.streetLine2}`}
                        </p>
                        <p className="text-sm text-muted-foreground">{formatCityLine(address)}</p>
                        <p className="text-sm text-muted-foreground">{address.country.name}</p>
                        <p className="text-sm text-muted-foreground">{address.phoneNumber}</p>
                      </div>
                    </Card>
                  </Label>
                  {!isSavedAddressComplete(address) && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-destructive">
                      <span className="inline-flex items-center gap-1.5">
                        <AlertCircle className="size-4 shrink-0" />
                        {t.incomplete}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onComplete(address)}
                      >
                        {t.complete}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </RadioGroup>
      )}

      <Button type="button" variant="outline" size="sm" onClick={onAddNew}>
        <Plus className="mr-1 size-4" />
        {t.addNew}
      </Button>
    </div>
  );
}
