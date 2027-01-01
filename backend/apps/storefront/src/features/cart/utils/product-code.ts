// Greek capitals that look like Latin ones, as on a Greek keyboard.
// Same letters as the server's search (apps/server/src/plugins/search/search-text.ts).
const GREEK = "ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ";
const LATIN = "ABEZHIKMNOPTYX";

/** A typed product code in lower case with Latin letters: "Α1034" with a Greek Α → "a1034". */
export function latinizeCode(code: string): string {
  return Array.from(code.toUpperCase(), (char) => LATIN[GREEK.indexOf(char)] ?? char)
    .join("")
    .toLowerCase();
}
