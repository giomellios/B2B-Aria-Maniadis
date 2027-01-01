import { LanguageCode, RequestContext } from "@vendure/core";
import { emailAddressChangeHandler, passwordResetHandler } from "@vendure/email-plugin";

/**
 * The customer asks for these emails from the storefront, which sends the language of the page with
 * every request. Anything other than English gets Greek, the shop's main language.
 */
const isEnglish = (ctx: RequestContext) => ctx.languageCode === LanguageCode.en;

/**
 * Gives Vendure's own "reset your password" and "confirm your new email address" emails Greek and
 * English subjects, and passes `isEnglish` to their templates. Call once, in vendure-config.ts.
 */
export function localizeAccountEmails() {
  passwordResetHandler
    .setSubject((_event, ctx) =>
      isEnglish(ctx) ? "Reset your ARIA password" : "Επαναφορά κωδικού στην ARIA"
    )
    .setTemplateVars((event) => ({
      isEnglish: isEnglish(event.ctx),
      passwordResetToken: event.user.getNativeAuthenticationMethod().passwordResetToken,
    }));

  emailAddressChangeHandler
    .setSubject((_event, ctx) =>
      isEnglish(ctx) ? "Confirm your new email address" : "Επιβεβαίωση νέας διεύθυνσης email"
    )
    .setTemplateVars((event) => ({
      isEnglish: isEnglish(event.ctx),
      identifierChangeToken: event.user.getNativeAuthenticationMethod().identifierChangeToken,
    }));
}
