"use client";

import { Button, Input, Field, FieldLabel, FieldError, FieldGroup } from "@/design-system";
import { useForm, Controller } from "react-hook-form";
import { Spinner } from "@/design-system/icons";
import { CountrySelect } from "@/components/shared/country-select";
import { useT } from "@/lib/i18n/provider";
import type { AddressInput, SavedAddress } from "@/lib/utils";

interface AddressFormProps {
  countries: Array<{ id: string; code: string; name: string }>;
  /** The saved address to edit; leave out for a new one. */
  address?: SavedAddress;
  /** Starting values of a new address. */
  defaultValues?: Partial<AddressInput>;
  onSubmit: (data: AddressInput) => Promise<void>;
  /** Leave out to hide the cancel button. */
  onCancel?: () => void;
  isSubmitting: boolean;
  submitLabel?: string;
}

/**
 * The address form of the address book and the checkout. Everything an order needs to be shipped is
 * required; the server actions check the same rules (isAddressInputComplete in lib/utils/address).
 */
export function AddressForm({
  countries,
  address,
  defaultValues,
  onSubmit,
  onCancel,
  isSubmitting,
  submitLabel,
}: AddressFormProps) {
  const t = useT();
  const {
    register,
    handleSubmit,
    formState: { errors },
    control,
  } = useForm<AddressInput>({
    defaultValues: address
      ? {
          fullName: address.fullName || "",
          company: address.company || "",
          streetLine1: address.streetLine1,
          streetLine2: address.streetLine2 || "",
          city: address.city || "",
          province: address.province || "",
          postalCode: address.postalCode || "",
          countryCode: address.country.code,
          phoneNumber: address.phoneNumber || "",
        }
      : { countryCode: countries[0]?.code || "", ...defaultValues },
  });

  /** Required, and not just spaces. */
  const required = (message: string) => ({
    validate: (value?: string) => !!value?.trim() || message,
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <FieldGroup className="my-6">
        <div className="grid grid-cols-2 gap-4">
          <Field className="col-span-2">
            <FieldLabel htmlFor="fullName">{t.address.fullName} *</FieldLabel>
            <Input
              id="fullName"
              aria-invalid={!!errors.fullName}
              {...register("fullName", required(t.address.fullNameRequired))}
              disabled={isSubmitting}
            />
            <FieldError>{errors.fullName?.message}</FieldError>
          </Field>

          <Field className="col-span-2">
            <FieldLabel htmlFor="company">{t.address.company}</FieldLabel>
            <Input id="company" {...register("company")} disabled={isSubmitting} />
          </Field>

          <Field className="col-span-2">
            <FieldLabel htmlFor="streetLine1">{t.address.streetLine1} *</FieldLabel>
            <Input
              id="streetLine1"
              aria-invalid={!!errors.streetLine1}
              {...register("streetLine1", required(t.address.streetRequired))}
              disabled={isSubmitting}
            />
            <FieldError>{errors.streetLine1?.message}</FieldError>
          </Field>

          <Field className="col-span-2">
            <FieldLabel htmlFor="streetLine2">{t.address.streetLine2}</FieldLabel>
            <Input id="streetLine2" {...register("streetLine2")} disabled={isSubmitting} />
          </Field>

          <Field>
            <FieldLabel htmlFor="city">{t.address.city} *</FieldLabel>
            <Input
              id="city"
              aria-invalid={!!errors.city}
              {...register("city", required(t.address.cityRequired))}
              disabled={isSubmitting}
            />
            <FieldError>{errors.city?.message}</FieldError>
          </Field>

          <Field>
            <FieldLabel htmlFor="province">{t.address.province}</FieldLabel>
            <Input id="province" {...register("province")} disabled={isSubmitting} />
            <FieldError>{errors.province?.message}</FieldError>
          </Field>

          <Field>
            <FieldLabel htmlFor="postalCode">{t.address.postalCode} *</FieldLabel>
            <Input
              id="postalCode"
              aria-invalid={!!errors.postalCode}
              {...register("postalCode", required(t.address.postalCodeRequired))}
              disabled={isSubmitting}
            />
            <FieldError>{errors.postalCode?.message}</FieldError>
          </Field>

          <Field>
            <FieldLabel htmlFor="countryCode">{t.address.country} *</FieldLabel>
            <Controller
              name="countryCode"
              control={control}
              rules={required(t.address.countryRequired)}
              render={({ field }) => (
                <CountrySelect
                  countries={countries}
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isSubmitting}
                />
              )}
            />
            <FieldError>{errors.countryCode?.message}</FieldError>
          </Field>

          <Field className="col-span-2">
            <FieldLabel htmlFor="phoneNumber">{t.address.phoneNumber} *</FieldLabel>
            <Input
              id="phoneNumber"
              type="tel"
              aria-invalid={!!errors.phoneNumber}
              {...register("phoneNumber", required(t.address.phoneRequired))}
              disabled={isSubmitting}
            />
            <FieldError>{errors.phoneNumber?.message}</FieldError>
          </Field>
        </div>
      </FieldGroup>

      <div className="flex gap-3 justify-end">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            {t.common.cancel}
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Spinner className="mr-2 h-4 w-4 animate-spin" />}
          {submitLabel ?? (address ? t.address.update : t.address.save)}
        </Button>
      </div>
    </form>
  );
}
