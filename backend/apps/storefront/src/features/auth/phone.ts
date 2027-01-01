/** Digits, spaces, "+", "-", "." and brackets, with 10 to 15 digits (Greek and foreign numbers). */
export function isPlausiblePhoneNumber(phone: string): boolean {
  const digits = phone.replace(/\D/g, "").length;
  return /^[\d\s+\-.()]+$/.test(phone) && digits >= 10 && digits <= 15;
}
