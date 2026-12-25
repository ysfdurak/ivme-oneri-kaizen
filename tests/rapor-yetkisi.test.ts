// Raporlar ekranı kimin (kullanıcı kararı 25 Aralık 2026): çalışan görmez; ekip lideri (ekibi olan çalışan), bölüm sorumlusu,
// müdür, direktör, genel müdür ve sistem yöneticisi görür. Menü, yönlendirici ve sunucu (MCP kazanc_ozeti) aynı işlevi
// (lib/model.ts › raporGorur) kullanır. Bulgu: rol × ekran yayılımında çalışanın menüsünde Raporlar vardı (ivme#123).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RAPOR_ROLLERI, raporGorur, ROLES } from "../lib/model";
import { runTool, araclarOf, MCP_TOOLS, ToolError } from "../lib/mcp-tools";
import { handleRpc } from "../lib/mcp-protocol";
import { migrateState } from "../lib/migrate";
import { initialState } from "../lib/seed";

const vitrin: any[] = JSON.parse(readFileSync(new URL("../lib/vitrin/users.json", import.meta.url), "utf8"));
const kim = (username: string) => vitrin.find((u) => u.username === username)!;

(async () => {
  // 1) Rol kuralı, vitrin kişileriyle.
  assert.equal(raporGorur(kim("calisan"), vitrin), false, "çalışan Raporlar'ı görmez");
  assert.equal(raporGorur(kim("ekip.lideri"), vitrin), true, "ekip lideri ekibi için görür");
  for (const u of ["op.lojistik", "mudur.lojistik", "direktor", "genelmudur", "admin"])
    assert.equal(raporGorur(kim(u), vitrin), true, u + " görür (davranış değişmedi)");
  // Akışta tek adımı yapan roller web'de zaten görmüyordu (TASK_NAV); kural da görmez der.
  for (const u of ["on.lojistik", "k16", "ik", "it"]) assert.equal(raporGorur(kim(u), vitrin), false, u + " görmez");
  // Ekibi pasife alınan ekip lideri çalışan gibidir; listede olmayan rol görmez; oturum yoksa görmez.
  const pasifEkip = vitrin.map((u) => (u.manager === "ekip" ? { ...u, active: 0 } : u));
  assert.equal(raporGorur(kim("ekip.lideri"), pasifEkip), false, "etkin ekibi olmayan ekip lideri görmez");
  assert.equal(raporGorur({ id: "x", role: "yeni-rol" }, vitrin), false, "bilinmeyen rol görmez");
  assert.equal(raporGorur(null, vitrin), false);
  for (const r of RAPOR_ROLLERI) assert.ok(r in ROLES, "rapor rolü tanımlı: " + r);
  assert.ok(!RAPOR_ROLLERI.includes("employee"), "çalışan rolü rapor rolleri listesinde yok");

  // 2) Sunucu: MCP rapor aracı çalışana listelenmez, çağrılırsa yetki hatası; müdür ve ekip lideri kullanır.
  const users: any[] = vitrin;
  const s = migrateState(initialState(), users);
  const calisan = kim("calisan"),
    lider = kim("ekip.lideri"),
    mudur = kim("mudur.lojistik");
  await assert.rejects(() => runTool("kazanc_ozeti", {}, s, users, calisan), ToolError, "çalışan kazanc_ozeti alamaz");
  assert.equal(typeof ((await runTool("kazanc_ozeti", {}, s, users, lider)) as any).toplam_ilk_yil_tl, "number");
  assert.equal(typeof ((await runTool("kazanc_ozeti", {}, s, users, mudur)) as any).toplam_ilk_yil_tl, "number");
  assert.ok(!araclarOf(calisan, users).some((t) => t.name === "kazanc_ozeti"));
  // Gecikmelerin kişi ve müdürlük kırılımı da rapor görünümü: çalışana kapalı, lider ve müdür görür.
  await assert.rejects(() => runTool("gecikenler", {}, s, users, calisan), ToolError, "çalışan gecikenler alamaz");
  assert.equal(typeof ((await runTool("gecikenler", {}, s, users, lider)) as any).toplam, "number");
  assert.equal(typeof ((await runTool("gecikenler", {}, s, users, mudur)) as any).toplam, "number");
  assert.ok(!araclarOf(calisan, users).some((t) => t.name === "gecikenler"));
  assert.ok(araclarOf(calisan, users).some((t) => t.name === "bekleyen_islerim"), "çalışan kendi gecikmelerini görmeye devam eder");
  assert.equal(araclarOf(mudur, users).length, MCP_TOOLS.length);
  assert.equal(araclarOf(lider, users).length, MCP_TOOLS.length);
  // Çalışanın kendi işleri (bekleyen_islerim, oneri_detayi, benzer_oneriler) yerinde.
  for (const n of ["bekleyen_islerim", "oneri_detayi", "benzer_oneriler"])
    assert.ok(araclarOf(calisan, users).some((t) => t.name === n), n + " çalışanda kalır");
  const run = (n: string, a: any) => runTool(n, a, s, users, calisan);
  const list: any = await handleRpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, run, araclarOf(calisan, users));
  assert.ok(!list.result.tools.some((t: any) => t.name === "kazanc_ozeti"), "tools/list çalışana rapor aracını göstermez");
  const call: any = await handleRpc(
    { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "kazanc_ozeti", arguments: {} } },
    run,
    araclarOf(calisan, users),
  );
  assert.equal(call.result.isError, true);
  assert.match(call.result.content[0].text, /yetkinizde değil/);
  assert.equal(call.result.structuredContent, undefined, "rapor verisi gitmez");

  // 3) Ekran: menü, yönlendirici ve çizim aynı kurala bağlı (rol × ekran testi tests/yuk/rol_ekran.py menüyü tarayıcıda denetler).
  const app = readFileSync(new URL("../app/uygulama.tsx", import.meta.url), "utf8");
  assert.match(app, /const raporlar = raporGorur\(user, users\)/, "ekran kuralı lib/model.ts › raporGorur'dan");
  assert.match(app, /\(raporlar \|\| id !== "reports"\)/, "menü Raporlar'ı yetkisize göstermez");
  assert.match(app, /if \(p === "reports" && !preOnly && !raporGorur\(user, users\)\) p = "overview";/, "yönlendirici yetkisizi başlangıç ekranına döndürür");
  assert.match(app, /page === "reports" && state && user && raporlar &&/, "Raporlar ekranı yetkisize çizilmez");
  assert.doesNotMatch(app, /onClick=\{\(\) => navigate\("reports"\)\}/, "Raporlar'a giden düğme yetkiye bakar");

  console.log("Rapor yetkisi testi geçti: çalışan Raporlar'ı ve rapor aracını görmez; ekip lideri ve yöneticiler görür.");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
