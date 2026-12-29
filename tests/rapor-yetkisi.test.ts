// Raporlar ekranı kimin (kullanıcı kararı 25 Aralık 2026): çalışan ve ekip lideri görmez (29 Aralık); bölüm sorumlusu,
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
  assert.equal(raporGorur(kim("calisan")), false, "çalışan Raporlar'ı görmez");
  assert.equal(raporGorur(kim("ekip.lideri")), false, "ekip lideri görmez (29 Aralık 2026 kararı)");
  for (const u of ["op.lojistik", "mudur.lojistik", "direktor", "genelmudur", "admin"])
    assert.equal(raporGorur(kim(u)), true, u + " görür (davranış değişmedi)");
  // Akışta tek adımı yapan roller web'de zaten görmüyordu (TASK_NAV); kural da görmez der.
  for (const u of ["on.lojistik", "k16", "ik", "it"]) assert.equal(raporGorur(kim(u)), false, u + " görmez");
  // Listede olmayan rol görmez; oturum yoksa görmez.
  assert.equal(raporGorur({ id: "x", role: "yeni-rol" }), false, "bilinmeyen rol görmez");
  assert.equal(raporGorur(null), false);
  for (const r of RAPOR_ROLLERI) assert.ok(r in ROLES, "rapor rolü tanımlı: " + r);
  assert.ok(!RAPOR_ROLLERI.includes("employee"), "çalışan rolü rapor rolleri listesinde yok");

  // 2) Sunucu: MCP rapor aracı çalışana listelenmez, çağrılırsa ekip liderine de; yetki hatası; müdür kullanır.
  const users: any[] = vitrin;
  const s = migrateState(initialState(), users);
  const calisan = kim("calisan"),
    lider = kim("ekip.lideri"),
    mudur = kim("mudur.lojistik");
  await assert.rejects(() => runTool("kazanc_ozeti", {}, s, users, calisan), ToolError, "çalışan kazanc_ozeti alamaz");
  await assert.rejects(() => runTool("kazanc_ozeti", {}, s, users, lider), ToolError, "ekip lideri de alamaz");
  assert.equal(typeof ((await runTool("kazanc_ozeti", {}, s, users, mudur)) as any).toplam_ilk_yil_tl, "number");
  assert.ok(!araclarOf(calisan, users).some((t) => t.name === "kazanc_ozeti"));
  // Gecikmelerin kişi ve müdürlük kırılımı da rapor görünümü: çalışana ve lidere kapalı, müdür görür.
  await assert.rejects(() => runTool("gecikenler", {}, s, users, calisan), ToolError, "çalışan gecikenler alamaz");
  await assert.rejects(() => runTool("gecikenler", {}, s, users, lider), ToolError, "ekip lideri de alamaz");
  assert.equal(typeof ((await runTool("gecikenler", {}, s, users, mudur)) as any).toplam, "number");
  assert.ok(!araclarOf(calisan, users).some((t) => t.name === "gecikenler"));
  assert.ok(araclarOf(calisan, users).some((t) => t.name === "bekleyen_islerim"), "çalışan kendi gecikmelerini görmeye devam eder");
  assert.equal(araclarOf(mudur, users).length, MCP_TOOLS.length);
  assert.equal(araclarOf(lider, users).length, araclarOf(calisan, users).length);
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
  assert.match(app, /const raporlar = raporGorur\(user\)/, "ekran kuralı lib/model.ts › raporGorur'dan");
  assert.match(app, /\(raporlar \|\| id !== "reports"\)/, "menü Raporlar'ı yetkisize göstermez");
  assert.match(app, /if \(p === "reports" && !preOnly && !raporGorur\(user\)\) p = "overview";/, "yönlendirici yetkisizi başlangıç ekranına döndürür");
  assert.match(app, /page === "reports" && state && user && raporlar &&/, "Raporlar ekranı yetkisize çizilmez");
  assert.doesNotMatch(app, /onClick=\{\(\) => navigate\("reports"\)\}/, "Raporlar'a giden düğme yetkiye bakar");

  console.log("Rapor yetkisi testi geçti: çalışan Raporlar'ı ve rapor aracını görmez, ekip lideri de; bölüm sorumlusu ve yöneticiler görür.");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
