import { Customer, RequestContext, VendureEvent } from "@vendure/core";

/**
 * Published when an administrator approves or revokes a B2B customer account.
 * customer-approved.email-handler.ts sends the "your account is approved" email from it.
 */
export class CustomerApprovalChangedEvent extends VendureEvent {
  constructor(
    public ctx: RequestContext,
    public customer: Customer,
    public approved: boolean
  ) {
    super();
  }
}
