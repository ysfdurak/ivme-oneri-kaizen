// IVM-04 (24 Aralık 2026): tek öneriye dokunan işlem yalnız o satırı okur. Liste ile kod uyuşmazsa işlem başka öneriyi
// bulamaz ya da benzer öneri uyarısını atlar; bu test kodun kendisinden denetler.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEK_ONERI, okunacakOneriler } from "../lib/workflow.ts";

const kaynak = readFileSync(new URL("../lib/workflow.ts", import.meta.url), "utf8");
const bas = kaynak.indexOf("const p = s.proposals.find((p) => p.id === b.id);");
/** İşlem adı → gövdesi (öneri bölümünde). */
const bolumler = [...kaynak.slice(bas).matchAll(/\n  if \(b\.action === "(\w+)"(?: \|\| b\.action === "(\w+)")?\)/g)].map((m, i, l) => ({
  adlar: [m[1], m[2]].filter(Boolean),
  govde: kaynak.slice(bas + m.index!, i + 1 < l.length ? bas + l[i + 1].index! : undefined),
}));

test("listede olan işlem başka öneriye bakmaz; bakan işlem listede değildir", () => {
  assert.ok(bas > 0 && bolumler.length > 20);
  for (const { adlar, govde } of bolumler)
    for (const ad of adlar)
      if (/s\.proposals|_all/.test(govde)) assert.ok(!TEK_ONERI.has(ad), ad + " bütün önerilere bakıyor");
      else assert.ok(TEK_ONERI.has(ad), ad + " tek öneriyle çalışır ama listede yok");
  const hepsi = new Set(bolumler.flatMap((b) => b.adlar));
  for (const ad of TEK_ONERI) assert.ok(hepsi.has(ad), ad + " öneri bölümünde yok");
});

test("okunacak öneriler", () => {
  assert.deepEqual(okunacakOneriler({ action: "comment", id: "A" }), { ids: ["A"] });
  assert.deepEqual(okunacakOneriler({ action: "duplicate", id: "A", of: "B" }), { ids: ["A", "B"] });
  assert.deepEqual(okunacakOneriler({ action: "accept", id: "A" }), { ids: ["A"], bolumdekiler: true });
  for (const b of [{ action: "reassignUser" }, { action: "comment" }, { action: "comment", id: ["A"] }, { action: "defineOrg", id: "A" }])
    assert.equal(okunacakOneriler(b), null);
});
