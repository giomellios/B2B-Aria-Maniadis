import assert from "node:assert/strict";
import { test } from "node:test";

import { Customer, Injector, RequestContext } from "@vendure/core";

import { CustomerApprovalChangedEvent } from "./customer-approval-event";
import { customerApprovedHandler } from "./customer-approved.email-handler";

const customer = new Customer({
  firstName: "Μαρία",
  lastName: "Παπαδάκη",
  emailAddress: "maria@example.com",
  customFields: { company: "ΔΟΚΙΜΗ ΑΕ" },
});
// The administrator's request, in English: it must not affect the email.
const ctx = {
  languageCode: "en",
  channel: { code: "default" },
  serialize: () => ({}),
} as unknown as RequestContext;
const globals = { fromAddress: "shop@example.com", signInUrl: "https://shop.example/el/sign-in" };

const handle = (approved: boolean) =>
  customerApprovedHandler.handle(
    new CustomerApprovalChangedEvent(ctx, customer, approved) as never,
    globals,
    {} as Injector
  );

test("approving a customer creates one Greek email to that customer", async () => {
  const email = await handle(true);
  assert.equal(email?.type, "customer-approved");
  assert.equal(email?.recipient, "maria@example.com");
  assert.equal(email?.subject, "Ο λογαριασμός σας στην ARIA εγκρίθηκε");
  assert.equal(email?.templateFile, "body.hbs");
  assert.equal(email?.templateVars.customerName, "Μαρία Παπαδάκη");
  assert.equal(email?.templateVars.company, "ΔΟΚΙΜΗ ΑΕ");
  assert.equal(email?.templateVars.signInUrl, globals.signInUrl);
});

test("revoking approval sends nothing", async () => {
  assert.equal(await handle(false), undefined);
});
