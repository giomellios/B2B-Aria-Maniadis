import { LanguageCode, PluginCommonModule, VendurePlugin } from "@vendure/core";

import { shopApiExtensions } from "./api/api-extensions";
import { OrderTrackingShopResolver } from "./api/order-tracking.resolver";
import {
  OrderPaymentInstructionsShopResolver,
  PaymentMethodInstructionsShopResolver,
} from "./api/payment-instructions.resolver";
import { carrierDetailsOrderProcess } from "./config/carrier-details-order-process";
import {
  bankTransferPaymentHandler,
  cashOnDeliveryPaymentHandler,
} from "./config/payment-handlers";
import { netFlatRateShippingCalculator } from "./config/shipping-calculator";
import { MAX_CARRIER_DETAILS_LENGTH } from "./constants";
import { CheckoutOptionsSeedService } from "./services/checkout-options-seed.service";
import { PaymentInstructionsService } from "./services/payment-instructions.service";
import "./types";

/**
 * The shop's delivery and payment options.
 *
 * - Shipping: ΕΛΤΑ, SPEEDEX and "Μεταφορική" (the customer's own transport company, typed into
 *   Order.customFields.carrierDetails; required when ShippingMethod.customFields.requiresCarrierDetails).
 *   Delivery prices are entered without VAT and taxed at the products' rate
 *   (netFlatRateShippingCalculator).
 * - Payment: bank deposit and cash on delivery, both settled by the admin in the Dashboard.
 * - Payment instructions: the admin writes how to pay on each payment method, per language
 *   (PaymentMethod.customFields.paymentInstructions, e.g. the bank account). Customers read it through
 *   the Shop API fields PaymentMethodQuote.paymentInstructions and Order.paymentInstructions, and in
 *   the order confirmation email (orderConfirmationEmailHandler, registered in vendure-config.ts).
 * - Tracking: the admin types the tracking number on the order (Order.customFields.trackingNumber,
 *   admin-only) and sets each shipping method's tracking page (ShippingMethod.customFields.trackingUrl,
 *   "{code}" = the number). Customers read it through the Shop API field Order.tracking.
 * - CheckoutOptionsSeedService creates these methods on first start (see there).
 */
@VendurePlugin({
  imports: [PluginCommonModule],
  compatibility: "^3.0.0",
  providers: [CheckoutOptionsSeedService, PaymentInstructionsService],
  shopApiExtensions: {
    schema: shopApiExtensions,
    resolvers: [
      OrderTrackingShopResolver,
      OrderPaymentInstructionsShopResolver,
      PaymentMethodInstructionsShopResolver,
    ],
  },
  configuration: (config) => {
    config.paymentOptions.paymentMethodHandlers.push(
      bankTransferPaymentHandler,
      cashOnDeliveryPaymentHandler
    );
    config.orderOptions.process.push(carrierDetailsOrderProcess);
    config.shippingOptions.shippingCalculators.push(netFlatRateShippingCalculator);

    config.customFields.ShippingMethod.push({
      name: "requiresCarrierDetails",
      type: "boolean",
      defaultValue: false,
      nullable: false,
      public: true,
      label: [
        { languageCode: LanguageCode.en, value: "Customer names the transport company" },
        { languageCode: LanguageCode.el, value: "Ο πελάτης δηλώνει μεταφορική εταιρεία" },
      ],
      description: [
        {
          languageCode: LanguageCode.en,
          value:
            "The storefront asks for the customer's transport company when this method is chosen.",
        },
        {
          languageCode: LanguageCode.el,
          value:
            "Το κατάστημα ζητά από τον πελάτη τη μεταφορική του εταιρεία όταν επιλέγει αυτόν τον τρόπο.",
        },
      ],
    });

    config.customFields.ShippingMethod.push({
      name: "trackingUrl",
      type: "string",
      length: 500,
      nullable: true,
      public: false,
      label: [
        { languageCode: LanguageCode.en, value: "Tracking page" },
        { languageCode: LanguageCode.el, value: "Σελίδα εντοπισμού αποστολής" },
      ],
      description: [
        {
          languageCode: LanguageCode.en,
          value:
            "The carrier's tracking page shown to customers. Write {code} where the tracking number goes, e.g. https://example.com/track?id={code}; without {code} the customer types the number there.",
        },
        {
          languageCode: LanguageCode.el,
          value:
            "Η σελίδα εντοπισμού της εταιρείας που βλέπει ο πελάτης. Γράψτε {code} εκεί που μπαίνει ο αριθμός αποστολής, π.χ. https://example.com/track?id={code}· χωρίς {code} ο πελάτης πληκτρολογεί τον αριθμό εκεί.",
        },
      ],
    });

    config.customFields.PaymentMethod.push({
      name: "paymentInstructions",
      type: "localeText",
      nullable: true,
      public: false,
      // The default input for localeText has a single line, which would drop the line breaks.
      ui: { component: "textarea-form-input" },
      label: [
        { languageCode: LanguageCode.en, value: "Payment instructions" },
        { languageCode: LanguageCode.el, value: "Οδηγίες πληρωμής" },
      ],
      description: [
        {
          languageCode: LanguageCode.en,
          value:
            "Shown to the customer at checkout, on the unpaid order and in the confirmation email, e.g. bank, account holder and IBAN, one per line. The order number is added automatically as the reference.",
        },
        {
          languageCode: LanguageCode.el,
          value:
            "Εμφανίζονται στον πελάτη στο ταμείο, στην ανεξόφλητη παραγγελία και στο email επιβεβαίωσης, π.χ. τράπεζα, δικαιούχος και IBAN, ένα σε κάθε γραμμή. Ο αριθμός παραγγελίας προστίθεται αυτόματα ως αιτιολογία.",
        },
      ],
    });

    config.customFields.Order.push({
      name: "trackingNumber",
      type: "string",
      length: 100,
      nullable: true,
      public: false,
      label: [
        { languageCode: LanguageCode.en, value: "Tracking number" },
        { languageCode: LanguageCode.el, value: "Αριθμός αποστολής (tracking)" },
      ],
      description: [
        {
          languageCode: LanguageCode.en,
          value:
            "The carrier's tracking number. The customer sees it with a tracking link on their order.",
        },
        {
          languageCode: LanguageCode.el,
          value:
            "Ο αριθμός αποστολής της μεταφορικής. Ο πελάτης τον βλέπει στην παραγγελία του, με σύνδεσμο εντοπισμού.",
        },
      ],
    });

    config.customFields.Order.push({
      name: "carrierDetails",
      type: "text",
      nullable: true,
      public: true,
      label: [
        { languageCode: LanguageCode.en, value: "Transport company" },
        { languageCode: LanguageCode.el, value: "Μεταφορική εταιρεία" },
      ],
      validate: (value: string | null | undefined) => {
        if (value && value.length > MAX_CARRIER_DETAILS_LENGTH) {
          return [
            {
              languageCode: LanguageCode.en,
              value: `At most ${MAX_CARRIER_DETAILS_LENGTH} characters.`,
            },
            {
              languageCode: LanguageCode.el,
              value: `Έως ${MAX_CARRIER_DETAILS_LENGTH} χαρακτήρες.`,
            },
          ];
        }
      },
    });
    return config;
  },
})
export class CheckoutOptionsPlugin {}
