// E-posta kalıbı (lib/eposta-kalibi.ts): Türkçe harfler, kalıplar, dosyadaki adresin önceliği, çakışma.
import assert from "node:assert/strict";
import { kaliptanEposta, kalipUygula, latinle } from "../lib/eposta-kalibi";

assert.equal(latinle("Şükrü ÇAĞLAR"), "sukrucaglar");
assert.equal(latinle("İlkay Işık"), "ilkayisik");
assert.equal(kaliptanEposta("Şükrü Çağlar", "s.caglar", "ad.soyad", "sirket.com.tr"), "sukru.caglar@sirket.com.tr");
assert.equal(kaliptanEposta("Ahmet Can Yılmaz", "", "ad.soyad", "@Sirket.com.tr"), "ahmet.yilmaz@sirket.com.tr", "ilk ad + son kelime");
assert.equal(kaliptanEposta("Gül Öz", "", "a.soyad", "x.com"), "g.oz@x.com");
assert.equal(kaliptanEposta("Gül Öz", "", "adsoyad", "x.com"), "guloz@x.com");
assert.equal(kaliptanEposta("Gül Öz", "", "ad_soyad", "x.com"), "gul_oz@x.com");
assert.equal(kaliptanEposta("Gül Öz", "", "soyad.ad", "x.com"), "oz.gul@x.com");
assert.equal(kaliptanEposta("Gül Öz", "GUL.OZ", "kullanici", "x.com"), "gul.oz@x.com");
assert.equal(kaliptanEposta("Tekad", "", "ad.soyad", "x.com"), "", "soyadı olmayan üretilmez");
assert.equal(kaliptanEposta("Gül Öz", "", "ad.soyad", "gecersiz"), "", "alan adı geçersizse üretilmez");

const r = kalipUygula(
  [
    { name: "Ali Kaya", username: "a1", email: "" },
    { name: "Ali Kaya", username: "a2", email: "" },
    { name: "Ayşe Demir", username: "a3", email: "ayse@baska.com" },
    { name: "Veli Ak", username: "a4", email: "" },
  ],
  "ad.soyad",
  "sirket.com",
);
assert.deepEqual(r.satirlar.map((x) => x.email), ["ali.kaya@sirket.com", "", "ayse@baska.com", "veli.ak@sirket.com"]);
assert.equal(r.uretilen, 2);
assert.deepEqual(r.cakisan, ["Ali Kaya"]);
console.log("E-posta kalıbı testleri geçti: Türkçe harfler, 6 kalıp, dosyadaki adres öncelikli, çakışan adres boş kalır.");
