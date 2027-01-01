import { LanguageCode, ShippingCalculator } from "@vendure/core";

/**
 * Flat delivery price, entered without VAT. The VAT rate is not typed in: it is the rate of the
 * goods in the order (the highest one, should they differ), so it follows the shop's tax settings.
 */
export const netFlatRateShippingCalculator = new ShippingCalculator({
  code: "net-flat-rate-shipping-calculator",
  description: [
    { languageCode: LanguageCode.en, value: "Fixed price, same VAT rate as the products" },
    { languageCode: LanguageCode.el, value: "Σταθερή τιμή, με τον ΦΠΑ των προϊόντων" },
  ],
  args: {
    rate: {
      type: "int",
      defaultValue: 0,
      ui: { component: "currency-form-input" },
      label: [
        { languageCode: LanguageCode.en, value: "Delivery price (without VAT)" },
        { languageCode: LanguageCode.el, value: "Τιμή μεταφορικών (χωρίς ΦΠΑ)" },
      ],
    },
  },
  calculate: (_ctx, order, args) => ({
    price: args.rate,
    priceIncludesTax: false,
    taxRate: Math.max(0, ...order.lines.map((line) => line.taxRate)),
  }),
});
