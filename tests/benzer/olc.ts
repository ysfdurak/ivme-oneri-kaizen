// Benzer öneri ölçümü. npx tsx tests/benzer/olc.ts [ayar|denetim|hepsi] [ayrıntı]
import { readFileSync } from "node:fs";
import { CATALOG } from "../../scripts/test-verisi/katalog";
import { EK } from "../../scripts/test-verisi/katalog-ek";
import * as yeni from "../../lib/similar";
export type Satir = { ayni: boolean; beklenen: string[]; o: any; sira: number };
export const katalog: any[] = [...Object.entries(CATALOG), ...Object.entries(EK)].flatMap(([operation, l]) =>
  l.map((e) => ({ operation, title: e.title, problem: e.problem[0], solution: e.solution[0], category: e.category, status: "Ön değerlendirme" })),
);
katalog.forEach((p, i) => (p.id = "K" + i));
export function satirlar(): Satir[] {
  // Beklenen başlık katalogda yoksa ölçüm sessizce yanlış çıkar; önce bu denetlenir.
  const adlar = new Set(katalog.map((p) => p.title));
  const say = { "=": 0, "-": 0 } as Record<string, number>;
  return readFileSync(new URL("./ciftler.txt", import.meta.url), "utf8").split("\n").filter((l) => /^(=|-\|)/.test(l)).map((l) => {
    const ayni = l[0] === "=";
    const a = l.slice(1).split("|");
    const [b, operation, title, problem, solution] = a;
    if (ayni) for (const t of b.split(";")) if (!adlar.has(t)) throw new Error("Katalogda yok: " + t);
    return { ayni, beklenen: ayni ? b.split(";") : [], o: { id: "Y", operation, title, problem, solution }, sira: ++say[l[0]] };
  });
}
export function olc(find: typeof yeni.findSimilar, s: Satir[], ayrinti = false) {
  const r = { ayni: 0, ilk1: 0, ilk5: 0, uyari: 0, farkli: 0, bosUyari: 0, yanlisDurdurma: 0, liste: 0 };
  for (const x of s) {
    const h = find(x.o, katalog, []);
    const i = h.findIndex((y) => x.beklenen.includes(y.proposal.title));
    if (x.ayni) {
      r.ayni++; if (i === 0) r.ilk1++; if (i >= 0) r.ilk5++; if (i >= 0 && h[i].score >= 0.4) r.uyari++;
      r.yanlisDurdurma += h.some((y) => y.score >= 0.4 && y.sameOperation && !x.beklenen.includes(y.proposal.title)) ? 1 : 0;
    } else {
      r.farkli++; if (h.length) r.bosUyari++; r.liste += h.length;
      if (h.some((y) => y.score >= 0.4 && y.sameOperation)) r.yanlisDurdurma++;
    }
    if (ayrinti && (x.ayni ? i !== 0 : h.length))
      console.log(x.ayni ? `KAÇTI(${i})` : "BOŞ UYARI", x.o.title, "→", h.slice(0, 2).map((y) => `${y.score} ${y.proposal.title} [${y.shared}]`).join(" · ") || "—");
  }
  return r;
}
