// Benzer öneri (27 Aralık 2026): kör testte "iyi çalışmıyor" denen arama. Ölçüm tests/benzer/ deneme setiyle yapılır.
import assert from "node:assert/strict";
import { findSimilar, possibleDuplicates, kok } from "../lib/similar";
import { katalog, olc, satirlar } from "./benzer/olc";

const s = satirlar();
const r = olc(findSimilar, s);
assert.equal(s.length, 100);
// Eski yöntem 60 karşılıktan 32'sini buluyordu; alt sınır bugünkü sonucun (56) biraz altı.
assert.ok(r.ilk5 >= 54, "karşılığı ilk beşte bulunan: " + r.ilk5);
assert.ok(r.bosUyari <= 9, "karşılığı yokken uyarı çıkan: " + r.bosUyari);
assert.equal(r.yanlisDurdurma, 0, "ilgisiz öneri kabulü durdurmamalı");

const mk = (title: string, problem: string, solution: string, operation = "Depolama") => ({ id: "x", title, problem, solution, operation });
const puan = (a: any, b: any, es: string[][] = []) =>
  findSimilar(a, [...katalog, { ...b, id: "y", status: "Tamamlandı" }], es, 200).find((h) => h.proposal.id === "y")?.score || 0;

// Kör testteki iki örnek (25 Aralık 2026).
const araba = findSimilar(mk("Toplama arabası", "Toplama arabaları dolunca itilmiyor.", "Daha hafif toplama arabası alınsın.", "Toplama"), katalog, []);
assert.match(araba[0].proposal.title, /araba/, "araba önerisi önde");
assert.ok(!araba.some((h) => /eldiven|Sesli|Yoğun saat/.test(h.proposal.title)), "yalnız bölüm adı ortak olan listelenmez");
const masa = findSimilar(mk("Okutma masası", "Ürünleri okuturken yerden kaldırıyoruz, belimiz ağrıyor.", "Bel hizasında okutma masası konsun.", "Mal Kabul"), katalog, []);
assert.match(masa[0]?.proposal.title || "", /makaslı masa/, "aynı bölümdeki masa önerisi bulunur");

// Canlı demoda (27 Aralık 2026) yalnız "uyarı, versin, ediliyor, fark" ortak diye ilgisiz öneri %21 ile çıkıyordu.
const skt = findSimilar(katalog.find((p) => p.title === "Son kullanma tarihinin kabulde okutulması"), katalog, []);
assert.ok(!skt.some((h) => /Eksik toplama/.test(h.proposal.title)), "ortak fiil benzerlik sayılmaz");

// Kalıp sözler benzerlik değildir; aynı bölümde bile kabulü durdurmaz.
assert.equal(
  puan(mk("Mal kabulde bekleme süresinin azaltılması", "Araçlar bekliyor, zaman kaybı oluşuyor.", "Randevu sistemi kurulsun."),
    mk("Yemekhanede bekleme süresinin azaltılması", "Çalışanlar sırada bekliyor, zaman kaybı oluşuyor.", "İkinci banko açılsın.")) >= 0.16,
  false,
);
// Hazır eş anlamlılar kurum listesi boşken de çalışır; kurumun grubu hazır listeye bağlanır.
const a = mk("Forklift aküsü bitiyor", "Vardiya ortasında akü bitiyor.", "Yedek akü alınsın.");
assert.ok(puan(a, mk("İstif aracının şarjı yetmiyor", "Gün ortasında araç duruyor.", "İkinci batarya bulundurulsun.")) >= 0.3);
assert.ok(puan(a, mk("Reach truck durdu", "Sebebi anlaşılmadı.", "Bakılsın."), [["forklift", "reach truck"]]) > 0.16);
for (const g of [["akü", "aküler", "aküsü", "akülerinin"], ["raf", "rafta", "raftaki", "rafların"], ["etiket", "etiketi", "etiketleri"], ["masa", "masası", "masalara"], ["kapak", "kapağı", "kapaklar"]])
  assert.equal(new Set(g.map(kok)).size, 1, g.join(","));
assert.notEqual(kok("karton"), kok("kartonsuz"), "-sız anlamı değiştirir");

// Kabul adımı yalnız bölümün önerilerini okur, ekran hepsini: durduran liste ikisinde aynı olmalı.
for (const x of s) {
  const p: any = { ...x.o, status: "Ön değerlendirme" };
  const l = (h: any[]) => h.map((y) => y.proposal.id + y.score).join();
  assert.equal(l(possibleDuplicates(p, katalog)), l(possibleDuplicates(p, katalog.filter((k) => k.operation === p.operation))));
}
// Uzun ve tuhaf metin aramayı kilitlemez.
const t = performance.now();
findSimilar(mk("a".repeat(200), "ı".repeat(3000), "raf ".repeat(700)), katalog, []);
findSimilar(mk("😀", "...", "123 456"), katalog, []);
assert.ok(performance.now() - t < 1000);
console.log(`Benzer öneri testi geçti: ${r.ilk5}/60 karşılık ilk beşte, karşılığı olmayan 40 öneriden ${r.bosUyari} tanesinde uyarı.`);
