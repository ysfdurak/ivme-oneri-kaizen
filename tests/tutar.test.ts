// Tutar kutusu (kör test, 29 Aralık 2026): yazarken binlik ayırıcı; nokta ya da virgülle yazılan ondalık 100 kat büyümez.
import assert from "node:assert/strict";
import { tutarOku, tutarYaz } from "../lib/tutar";

/** Tuş tuş yazar: kutunun gösterdiği metne bir karakter eklenir. */
const yaz = (tuslar: string, dil: "tr" | "en") => {
  let v = "";
  for (const c of tuslar) v = tutarOku(tutarYaz(v, dil) + c, c, dil);
  return v;
};
const sil = (v: string, dil: "tr" | "en") => tutarOku(tutarYaz(v, dil).slice(0, -1), "", dil);
for (const dil of ["tr", "en"] as const) {
  assert.equal(yaz("1500000", dil), "1500000");
  assert.equal(yaz("1500.50", dil), "1500.50", dil + " nokta ondalık");
  assert.equal(yaz("1500,50", dil), "1500.50", dil + " virgül ondalık");
  assert.equal(yaz("0,5", dil), "0.5");
  assert.equal(yaz("007", dil), "7");
  assert.equal(yaz("12a-3", dil), "123");
  assert.equal(sil("1500", dil), "150", "silince ayırıcı ondalığa dönmez");
  assert.equal(sil("1500.5", dil), "1500.");
  assert.equal(sil("7", dil), "");
  assert.equal(tutarOku("1500.50", "1500.50", dil), "1500.50", "yapıştırma");
  assert.equal(tutarOku("1.500.000", "1.500.000", dil), "1500000");
  assert.equal(tutarOku("1,234.5", "1,234.5", dil), "1234.5");
  assert.equal(tutarOku("150.000 ₺", "150.000 ₺", dil), "150000");
}
assert.equal(tutarYaz(150000, "tr"), "150.000");
assert.equal(tutarYaz("1234567.8", "tr"), "1.234.567,8");
assert.equal(tutarYaz(150000, "en"), "150,000");
assert.equal(tutarYaz("", "tr"), "");
console.log("Tutar kutusu: binlik ayırıcı, ondalık, silme ve yapıştırma iki dilde doğru");
