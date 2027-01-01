import assert from "node:assert/strict";
import { test } from "node:test";

import { normalizeCode, normalizedCodeSql, normalizedTextSql, normalizeText } from "./search-text";

test("normalizeText ignores case, accents, dialytika and final sigma", () => {
  for (const word of ["καπέλο", "καπελο", "ΚΑΠΕΛΟ", "ΚΑΠΈΛΟ", "Καπέλο"]) {
    assert.equal(normalizeText(word), "καπελο");
  }
  for (const word of ["τζόκεϊ", "τζοκει", "ΤΖΟΚΕΪ", "ΤΖΌΚΕΪ"]) {
    assert.equal(normalizeText(word), "τζοκει");
  }
  assert.equal(normalizeText("ΐΰϋ"), "ιυυ");
  assert.equal(normalizeText("Σάκος"), normalizeText("ΣΑΚΟΣ"));
});

test("normalizeText handles accents sent as separate characters", () => {
  assert.equal(normalizeText("τζόκεϊ".normalize("NFD")), "τζοκει");
});

test("normalizeText keeps Latin letters, digits and punctuation, and Greek as Greek", () => {
  assert.equal(normalizeText("Bag-12 café"), "bag-12 café");
  assert.equal(normalizeText("Α"), "α");
});

test("normalizeCode treats look-alike Greek and Latin letters as equal", () => {
  for (const code of ["A1034", "a1034", "Α1034", "α1034", "ά1034"]) {
    assert.equal(normalizeCode(code), "a1034");
  }
  assert.equal(normalizeCode("ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ"), normalizeCode("ABEZHIKMNOPTYX"));
  assert.equal(normalizeCode("ΓΔ12"), "γδ12");
});

test("the SQL versions use complete character maps", () => {
  // translate() deletes characters that have no counterpart, so both maps must be equally long.
  for (const sql of [normalizedTextSql("x"), normalizedCodeSql("x")]) {
    const maps = [...sql.matchAll(/'([^']*)', '([^']*)'/g)];
    assert.ok(maps.length > 0);
    for (const [, from, to] of maps) assert.equal(from.length, to.length);
  }
});
