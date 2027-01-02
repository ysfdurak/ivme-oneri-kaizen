// İngilizce kurulumda uzun kullanıcı metni çeviride sunucuyu durdurmaz (1 Ocak 2027): kalıp eşleme uzunluğun küpüyle yavaşlıyordu,
// 6.000 harflik bir öneri metni saniyeler, daha uzunu dakikalar tutuyordu.
import assert from "node:assert/strict";
import { translate, translateParts } from "../lib/i18n";
import en from "../lib/i18n/en.json";

const sure = (f: () => void) => {
  const a = performance.now();
  f();
  return performance.now() - a;
};
translate("ısın", "en");
const kaliplar = Object.keys(en).filter((k) => (k.match(/\{\d+\}/g) || []).length > 1);
assert.ok(kaliplar.length > 50);
// Her kalıbın ara sözleri yinelenir ama sonu tutmaz: en kötü hâl. Sınırın altında ve üstünde denenir.
for (const n of [3900, 6000, 1_000_000]) {
  const ms = sure(() => {
    for (const k of kaliplar.slice(0, n > 10_000 ? 5 : undefined)) {
      const s = k.split(/\{\d+\}/), ara = s.slice(1, -1).join("") || "x";
      const m = (s[0] + ara.repeat(Math.ceil(n / ara.length))).slice(0, n) + " qX";
      translate(m, "en");
      translateParts([m, " ", "5"], "en");
    }
  });
  assert.ok(ms < 8000, `${n} harf: ${Math.round(ms)} ms`);
}
// Başı ve sonu tutan, yalnız ortadaki bir sözü eksik metin de beklemez (sıra denetimi; yukarıdakini son söz zaten eler).
const ortasiEksik = sure(() => {
  for (const k of kaliplar) {
    const s = k.split(/\{\d+\}/);
    for (let e = 3; e < s.length - 1; e++)
      for (let n = 3800; n < 3805; n++) {
        const ara = s.slice(1, e).join("x");
        translate(s[0] + "x" + ara.repeat(Math.ceil(n / ara.length)).slice(0, n) + "x" + s.slice(e + 1).join("x"), "en");
      }
  }
});
assert.ok(ortasiEksik < 3000, `ortası eksik: ${Math.round(ortasiEksik)} ms`);
assert.ok(sure(() => translate("a" + " ".repeat(3900) + "b", "en")) < 50);
// Kısa iletiler ve içindeki uzun ad yine çevrilir.
for (const k of Object.keys(en)) {
  if (!/^[^{]{8,}\{0\}[^{]*$/.test(k)) continue;
  const m = k.replace("{0}", "Q".repeat(200));
  assert.notEqual(translate(m, "en"), m, k);
}
assert.equal(translateParts([", ", "", " genel müdürlük"], "en"), ",  general directorates");
// Uzun boşluk dizisi de beklemez; kişinin yazdığı boşluklar değerde olduğu gibi kalır.
const bosluk = " ".repeat(900);
assert.ok(
  sure(() => {
    for (const k of kaliplar) {
      const s = k.split(/\{\d+\}/);
      translateParts([s.join(bosluk.slice(0, 900 / (s.length - 1)))], "en");
    }
  }) < 2000,
);
assert.equal(translateParts([", ", "Depo" + bosluk + "A", " genel müdürlük"], "en"), ", Depo" + bosluk + "A general directorates");
console.log("uzun-metin: çeviri uzun kullanıcı metninde beklemiyor");
