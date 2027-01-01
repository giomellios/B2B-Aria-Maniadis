import { EmailEventListener } from "@vendure/email-plugin";

import { CustomerApprovalChangedEvent } from "./customer-approval-event";
import "./types";

/**
 * "Your account is approved" email, sent when an administrator approves a customer (not on revoke).
 * Register it in the EmailPlugin's `handlers` (vendure-config.ts); the template
 * `customer-approved/body.hbs` needs the global template variable `signInUrl`.
 *
 * Always Greek, the shop's main language: `event.ctx` is the administrator's request, so its
 * language says nothing about the customer's.
 */
export const customerApprovedHandler = new EmailEventListener("customer-approved")
  .on(CustomerApprovalChangedEvent)
  .filter((event) => event.approved)
  .setRecipient((event) => event.customer.emailAddress)
  .setFrom("{{ fromAddress }}")
  .setSubject("Ο λογαριασμός σας στην ARIA εγκρίθηκε")
  .setTemplateVars((event) => ({
    customerName: `${event.customer.firstName} ${event.customer.lastName}`.trim(),
    company: event.customer.customFields.company,
  }));
