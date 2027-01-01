import assert from "node:assert/strict";
import { test } from "node:test";

import {
  Customer,
  EntityHydrator,
  Injector,
  Order,
  OrderPlacedEvent,
  Payment,
  PaymentMethodService,
  RequestContext,
  ShippingLine,
} from "@vendure/core";

import { createNewOrderEmailHandler } from "./new-order.email-handler";

const ctx = {
  languageCode: "el",
  channel: { code: "default" },
  serialize: () => ({}),
} as unknown as RequestContext;

const injector = {
  get: (token: unknown) =>
    token === EntityHydrator
      ? { hydrate: () => Promise.resolve() }
      : token === PaymentMethodService
        ? {
            findAll: () =>
              Promise.resolve({ items: [{ code: "bank-transfer", name: "Κατάθεση" }] }),
          }
        : undefined,
} as unknown as Injector;

const handle = (company: string, dashboardUrl?: string) => {
  const order = new Order({
    id: 7,
    code: "ABC123",
    lines: [],
    shippingLines: [new ShippingLine({})],
    payments: [
      new Payment({ method: "bank-transfer", state: "Declined" }),
      new Payment({ method: "bank-transfer", state: "Authorized" }),
    ],
    customer: new Customer({ firstName: "Μαρία", lastName: "Παππά", customFields: { company } }),
  });
  return createNewOrderEmailHandler({
    recipient: "a@example.com, b@example.com",
    dashboardUrl,
  }).handle(
    new OrderPlacedEvent("ArrangingPayment", "PaymentAuthorized", ctx, order) as never,
    {},
    injector
  );
};

test("a placed order creates one email to the shop, with a link to the order", async () => {
  const email = await handle("Παππά & Υιοί", "https://shop.example/dashboard/");
  assert.equal(email?.type, "new-order");
  assert.equal(email?.recipient, "a@example.com, b@example.com");
  assert.equal(email?.templateVars.who, "Παππά & Υιοί");
  assert.equal(email?.templateVars.paymentMethods, "Κατάθεση");
  assert.equal(email?.templateVars.orderUrl, "https://shop.example/dashboard/orders/7");
});

test("no company: the contact's name; no Dashboard address: no link", async () => {
  const email = await handle("");
  assert.equal(email?.templateVars.who, "Μαρία Παππά");
  assert.equal(email?.templateVars.orderUrl, undefined);
});
