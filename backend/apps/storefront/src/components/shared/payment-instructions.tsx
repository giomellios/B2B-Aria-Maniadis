import { CopyButton } from "@/components/shared/copy-button";
import { Msg } from "@/lib/i18n/msg";

/** An IBAN inside free text, with or without spaces between its groups. */
const IBAN = /\b[A-Z]{2}\d{2}(?:[ \u00a0]?[A-Z0-9]{4}){2,7}(?:[ \u00a0]?[A-Z0-9]{1,3})?\b/;

/**
 * How to pay for an order (PaymentMethod instructions written by the shop in the Dashboard, e.g. the
 * bank account), with the order number as the payment reference.
 */
export function PaymentInstructions({ text, reference }: { text: string; reference: string }) {
  return (
    <div className="space-y-1 text-sm">
      {text.split(/\r?\n/).map((line, index) => {
        const iban = line.match(IBAN)?.[0].replace(/\s/g, "");
        return (
          <div key={index} className="flex min-h-5 flex-wrap items-center gap-x-2">
            <span className="min-w-0 break-words">{line}</span>
            {iban && <CopyButton value={iban} name="IBAN" />}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-x-2 pt-2">
        <span className="text-muted-foreground">
          <Msg k="paymentInstructions.reference" />:
        </span>
        <span className="select-all font-mono font-semibold">{reference}</span>
        <CopyButton value={reference} name={reference} />
      </div>
    </div>
  );
}
