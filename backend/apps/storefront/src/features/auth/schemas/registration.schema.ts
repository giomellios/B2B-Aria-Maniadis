import * as z from "zod";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { isPlausiblePhoneNumber } from "@/features/auth/phone";
import { VIES_COUNTRIES, isPlausibleVatNumber, type ViesCountry } from "@/features/auth/vies";

/** The message for a VAT number that fails `isPlausibleVatNumber`. */
export function vatInvalidMessage(v: Dictionary["auth"]["validation"], country: ViesCountry) {
  return country === "EL" ? v.vatInvalidGreek : v.vatInvalid;
}

export function createRegistrationSchema(v: Dictionary["auth"]["validation"]) {
  const vatFields = z.object({
    country: z.enum(VIES_COUNTRIES),
    vatNumber: z.string().trim().min(1),
  });

  return z
    .object({
      emailAddress: z.string().email(v.email),
      firstName: z.string().trim().min(1, v.firstNameRequired),
      lastName: z.string().trim().min(1, v.lastNameRequired),
      country: z.enum(VIES_COUNTRIES),
      vatNumber: z.string().trim().min(1, v.vatRequired),
      company: z.string().trim().min(1, v.companyRequired),
      address: z.string().trim().min(1, v.addressRequired),
      mobileNumber: z
        .string()
        .trim()
        .min(1, v.mobileRequired)
        .refine(isPlausiblePhoneNumber, v.mobileInvalid),
      password: z.string().min(8, v.passwordMin),
      confirmPassword: z.string(),
    })
    .refine((data) => isPlausibleVatNumber(data.vatNumber, data.country), {
      path: ["vatNumber"],
      error: (issue) => vatInvalidMessage(v, (issue.input as { country: ViesCountry }).country),
      // By default this would only run once every other field is valid.
      when: ({ value }) => vatFields.safeParse(value).success,
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: v.passwordsDontMatch,
      path: ["confirmPassword"],
    });
}

export type RegistrationFormData = z.infer<ReturnType<typeof createRegistrationSchema>>;
