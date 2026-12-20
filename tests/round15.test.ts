// Tur 15: fikre destek (endorse) 18.12.2026 saha kararıyla kaldırıldı ("bu fikri destekliyorum diye bir alana ihtiyaç yok").
// Kural: yeni destek alınmaz; eski kayıtlardaki destek listesi istemciye ve MCP'ye gitmez; arayüzde düğme yok.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyCommand } from "../lib/workflow";
import { migrateState } from "../lib/migrate";
import { initialState, DEMO_USERS } from "../lib/seed";
import { endorseView, redactProposal } from "../lib/model";

const users: any[] = DEMO_USERS.map((u) => ({ ...u, directorate: "Lojistik Müdürlüğü", active: 1 }));
const by = (id: string) => users.find((u) => u.id === id)!;
const s = migrateState(initialState(), users);
const call = (b: any, u: any) => applyCommand(s, b, u, users);
const id = call(
  { action: "create", title: "Forklift şarj alanı düzeni", problem: "Şarj sırası karışıyor.", solution: "Sıra panosu.", operation: s.operations[0] },
  by("calisan"),
)!;
const p = s.proposals.find((x) => x.id === id)!;

// Yeni destek alınmaz.
assert.throws(() => call({ action: "endorse", id, on: true }, by("mudur")), /Fikre destek kaldırıldı/);
assert.equal((p.endorsements || []).length, 0);

// Eski kayıttaki destek listesi dışarı gitmez; sayı da gitmez.
p.endorsements = ["mudur", "teknik"];
const v = endorseView(redactProposal(p, "calisan"), "calisan") as any;
assert.equal(v.endorsements, undefined);
assert.equal(v.endorseCount, undefined);
assert.ok(!JSON.stringify(v).includes("endorse"));

// Arayüzde, benzer öneri panelinde ve MCP'de destek kalmadı.
for (const f of ["app/uygulama.tsx", "app/similar-panel.tsx", "app/api/similar/route.ts", "lib/mcp-tools.ts"]) {
  const t = readFileSync(f, "utf8");
  assert.ok(!/destekliyorum|Destekle\b|endorseCount|endorsedByMe|destek: p\./.test(t), f + " hâlâ fikre destek içeriyor");
}
console.log("round15 passed");
