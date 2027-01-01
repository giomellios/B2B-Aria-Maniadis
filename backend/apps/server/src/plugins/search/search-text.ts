/**
 * Text normalisation for search, in two identical versions: one for the typed term (JavaScript) and
 * one for the searched columns (SQL). Both sides must go through the same mapping to match.
 * Pure functions only, no Vendure services.
 */

// Greek letters → lower case, without accents or dialytika, final sigma as σ. The capitals are
// listed too because Postgres lower() leaves Greek unchanged on databases with the "C" locale.
const GREEK_FROM = "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩΆΈΉΊΌΎΏΪΫάέήίόύώϊϋΐΰς";
const GREEK_TO = "αβγδεζηθικλμνξοπρστυφχψωαεηιουωιυαεηιουωιυιυσ";

// Greek letters whose capital looks like a Latin one (Α/A, Ρ/P, Χ/X…), after normalising.
const LOOKALIKE_FROM = "αβεζηικμνορτυχ";
const LOOKALIKE_TO = "abezhikmnoptyx";

function translate(text: string, from: string, to: string): string {
  return Array.from(text, (char) => {
    const index = from.indexOf(char);
    return index === -1 ? char : to[index];
  }).join("");
}

/** "Καπέλο", "ΚΑΠΕΛΟ" and "καπελο" all become "καπελο". */
export function normalizeText(text: string): string {
  // NFC first: some keyboards and copied text send the accent as a separate character.
  return translate(text.normalize("NFC").toLowerCase(), GREEK_FROM, GREEK_TO);
}

/** normalizeText for product codes: "Α1034" typed with a Greek Α also becomes "a1034". */
export function normalizeCode(text: string): string {
  return translate(normalizeText(text), LOOKALIKE_FROM, LOOKALIKE_TO);
}

/**
 * SQL version of normalizeText, for use inside to_tsvector(), which lower-cases Latin letters itself.
 * `expression` is a column or SQL expression, never user input.
 */
export function normalizedTextSql(expression: string): string {
  return `translate(${expression}, '${GREEK_FROM}', '${GREEK_TO}')`;
}

/**
 * SQL version of normalizeCode. Both mappings are merged into one translate(), which is faster.
 * `expression` is a column or SQL expression, never user input.
 */
export function normalizedCodeSql(expression: string): string {
  const from = GREEK_FROM + LOOKALIKE_FROM;
  return `translate(lower(${expression}), '${from}', '${normalizeCode(from)}')`;
}
