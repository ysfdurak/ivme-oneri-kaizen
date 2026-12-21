// Pasif kullanıcı uyarısı (22 Aralık 2026 portföy denetimi): yalnız matriste görevi kalan pasif kişi
// "0 açık iş pasif kullanıcıların üzerinde bekliyor" uyarısını çıkarıyordu.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { workloadOf } from "../lib/model";

const oneri = (owner: string, status: string, actions: any[] = []) => ({ owner, status, actions });
const proposals = [
  oneri("a", "Ön değerlendirme"),
  oneri("a", "Tamamlandı"),
  oneri("b", "Uygulama", [{ owner: "a", status: "Devam ediyor" }, { owner: "a", status: "Tamamlandı" }]),
];
const matrix = [{ pre: "a", gain: "c" }, { score: "c" }];
assert.deepEqual(workloadOf(proposals, matrix, "a"), { proposals: 1, actions: 1, matrix: 1 });
assert.deepEqual(workloadOf(proposals, matrix, "c"), { proposals: 0, actions: 0, matrix: 2 }, "yalnız matris görevi");

// Uyarı, gösterdiği sayıyla aynı koşulla açılır: matris görevi koşula girmez.
const ekran = readFileSync(new URL("../app/uygulama.tsx", import.meta.url), "utf8");
const kosul = ekran.match(/const strandedUsers = users[\s\S]*?;/)![0];
assert.match(kosul, /w\.proposals \+ w\.actions > 0/);
assert.ok(!/matrix/.test(kosul), "matris görevi 'bekleyen iş' sayılmaz");
console.log("Pasif kullanıcı uyarısı: tamam");
