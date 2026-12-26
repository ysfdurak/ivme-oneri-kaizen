// Ders 7 yardımcı aracı: benzer öneri puanının nasıl hesaplandığını adım adım gösterir.
// Kullanım:
//   TSX=$(ls node_modules/.pnpm/tsx@*/node_modules/tsx/dist/cli.mjs | head -1)
//   node "$TSX" docs/dersler/araclar/benzerlik-dene.ts
// Aşağıdaki metinleri değiştir, eş anlamlı ekle ve puanın nasıl değiştiğine bak.
import { tokenize, findSimilar, SIMILAR_THRESHOLD } from "../../../lib/similar";

const yeni = {
  title: "Rampada araç bekleme süresi uzun",
  problem: "Araçlar rampa önünde sırasız bekliyor, boşaltma gecikiyor.",
  solution: "Randevu sistemi ve rampa sıra ekranı kurulsun.",
  operation: "Mal Kabul",
};
const eski: any[] = [
  { id: "A", title: "Araç kabulünde randevu", problem: "Tedarikçi araçları aynı saatte geliyor ve rampada bekliyor.", solution: "Saatlik randevu planı yapılsın.", operation: "Mal Kabul", status: "Tamamlandı" },
  { id: "B", title: "Müşteri beklentisi anketi", problem: "Müşteri beklentileri ölçülmüyor.", solution: "Üç ayda bir anket yapılsın.", operation: "Sevkiyat", status: "Tamamlandı" },
  { id: "C", title: "Forklift şarj alanı", problem: "Şarj alanı dağınık.", solution: "Şarj istasyonları yeniden yerleşsin.", operation: "Depolama", status: "Tamamlandı" },
];

console.log("1) Kelime kökleri (çekim ekleri ayrılmış, dolgu kelimeleri atılmış):");
console.log("   yeni başlık :", [...tokenize(yeni.title)].join(" · "));
console.log("   yeni metin  :", [...tokenize(yeni.problem + " " + yeni.solution)].join(" · "));
console.log("\n2) Puanlar (eşik " + SIMILAR_THRESHOLD + "; altı listelenmez):");
const sonuc = findSimilar(yeni, eski, [], 5);
for (const h of sonuc) console.log(`   ${h.proposal.id} "${h.proposal.title}" → ${h.score}  ortak: ${h.shared.join(", ")}`);
for (const p of eski) if (!sonuc.some((h) => h.proposal.id === p.id)) console.log(`   ${p.id} "${p.title}" → eşiğin altında`);

console.log("\n3) Kökleme: aynı kelimenin biçimleri");
for (const [a, b] of [["araç", "araçlar"], ["bekleme", "beklenti"], ["palet", "paletler"], ["akü", "aküsünün"], ["bekleme", "bekliyor"]])
  console.log(`   ${a.padEnd(8)} → ${[...tokenize(a)][0] ?? "(atıldı)"}   ${b.padEnd(9)} → ${[...tokenize(b)][0]}`);

console.log("\n4) Eş anlamlı eklenince ('araç' = 'çekici'):");
const kamyon = [{ ...eski[0], id: "D", title: "Çekici kabulünde sıra", problem: "Tedarikçi çekicileri aynı saatte geliyor.", solution: "Saatlik randevu planı yapılsın." }];
console.log("   eş anlamsız :", findSimilar(yeni, kamyon, [], 5)[0]?.score ?? "eşiğin altında");
console.log("   eş anlamlı  :", findSimilar(yeni, kamyon, [["araç", "çekici"]], 5)[0]?.score ?? "eşiğin altında");
