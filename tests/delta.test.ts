// İstemcinin kısmi yenilemeyi listeye işlemesi (lib/delta.ts → mergeDelta).
import assert from "node:assert/strict";
import { mergeDelta } from "../lib/delta";

const s = {
  proposals: [
    { id: "C", ord: 3, title: "c" },
    { id: "B", ord: 2, title: "b" },
    { id: "A", ord: 1, title: "a" },
  ],
  audit: [{ text: "eski" }],
  matrix: [1],
};
// Değişen yerinde güncellenir, sıra korunur; dokunulmayan nesne aynı kalır (React gereksiz çizmez).
let m = mergeDelta(s, { proposals: [{ id: "B", ord: 2, title: "b2" }], removed: [], audit: [] });
assert.deepEqual(m.proposals.map((p) => p.id + p.title), ["Cc", "Bb2", "Aa"]);
assert.equal(m.proposals[0], s.proposals[0]);
assert.equal(m.audit, s.audit, "boş geçmiş delta'sı geçmişi değiştirmez");
assert.equal(m.matrix, s.matrix);
// Yeni öneri en üste (büyük ord), yeni görünür olan eski öneri ord'una göre araya girer.
m = mergeDelta(s, { proposals: [{ id: "Z", ord: 1.5, title: "z" }, { id: "D", ord: 4, title: "d" }] });
assert.deepEqual(m.proposals.map((p) => p.id), ["D", "C", "B", "Z", "A"]);
// Silinen ya da artık görülmeyen çıkar.
m = mergeDelta(s, { proposals: [], removed: ["C", "yok"] });
assert.deepEqual(m.proposals.map((p) => p.id), ["B", "A"]);
// Yöneticiye gelen yeni geçmiş satırları başa eklenir.
m = mergeDelta(s, { proposals: [], audit: [{ text: "yeni2" }, { text: "yeni1" }] });
assert.deepEqual(m.audit!.map((a) => a.text), ["yeni2", "yeni1", "eski"]);
// Girdi değişmez (saf işlev).
assert.deepEqual(s.proposals.map((p) => p.id), ["C", "B", "A"]);
console.log("Delta birleştirme testleri geçti: yerinde güncelleme, ord sırası, çıkarma, geçmiş, saf işlev.");
