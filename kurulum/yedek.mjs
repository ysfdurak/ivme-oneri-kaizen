// İvme veritabanı yedeği ve geri yükleme (kendi sunucusunda kurulum: kurulum/KURULUM.md → "Yedek").
//   node kurulum/yedek.mjs al [hedef-klasör]        → ivme-yedek-YYYYMMDD-HHMM.sqlite (uygulama çalışırken alınabilir)
//   node kurulum/yedek.mjs dogrula <dosya>          → dosya açılıyor mu, tablolar ve öneri sayısı
//   node kurulum/yedek.mjs geri-yukle <dosya>       → UYGULAMA DURMUŞKEN çalıştırın; mevcut veri önce .eski olarak saklanır
// Veri klasörü VERI_DIZINI (varsayılan /veri). Konteynerde: docker compose exec ivme node kurulum/yedek.mjs al /veri/yedek
// SQLite'ın "VACUUM INTO" komutu çalışan uygulamayı durdurmadan tutarlı bir kopya üretir.
// node:sqlite Node 22'de "deneysel" uyarısı basar; yedek çıktısını kirletmesin diye yalnız bu uyarı susturulur.
const uyar = process.emitWarning;
process.emitWarning = (w, ...r) => (String(w?.message ?? w).includes("SQLite is an experimental") ? undefined : uyar.call(process, w, ...r));
const { DatabaseSync } = await import("node:sqlite");
import { readdirSync, existsSync, mkdirSync, renameSync, copyFileSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const VERI = process.env.VERI_DIZINI || "/veri";
const D1 = join(VERI, "v3", "d1", "miniflare-D1DatabaseObject");
const [, , komut, arg] = process.argv;

function veritabani() {
  if (!existsSync(D1)) throw Error(`Veritabanı bulunamadı: ${D1}. Uygulama en az bir kez açıldı mı?`);
  const dosyalar = readdirSync(D1).filter((f) => f.endsWith(".sqlite") && f !== "metadata.sqlite");
  if (dosyalar.length !== 1) throw Error(`Beklenen tek veritabanı dosyası yerine ${dosyalar.length} dosya var: ${D1}`);
  return join(D1, dosyalar[0]);
}
function ozet(dosya) {
  const db = new DatabaseSync(dosya, { readOnly: true });
  try {
    const tablolar = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map((r) => r.name);
    if (!tablolar.includes("workspace")) throw Error("Bu dosya bir İvme veritabanı değil (workspace tablosu yok).");
    // Satır bazlı depolama (Aralık 2026): öneriler ws_proposal'da. Eski biçimde (bölünmemiş) bütün JSON workspace.data'da.
    const ws = db.prepare("SELECT data FROM workspace WHERE id='main'").get();
    const oneri = ws?.data
      ? (JSON.parse(ws.data).proposals || []).length
      : tablolar.includes("ws_proposal")
        ? db.prepare("SELECT COUNT(*) AS n FROM ws_proposal WHERE ws='main'").get().n
        : 0;
    const kisi = db.prepare("SELECT COUNT(*) AS n FROM users").get().n;
    return { tablolar, oneri, kisi, butunluk: db.prepare("PRAGMA integrity_check").get().integrity_check };
  } finally {
    db.close();
  }
}
const damga = () => new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 13);

try {
  if (komut === "al") {
    const hedef = resolve(arg || join(VERI, "yedek"));
    mkdirSync(hedef, { recursive: true });
    const cikti = join(hedef, `ivme-yedek-${damga()}.sqlite`);
    const db = new DatabaseSync(veritabani());
    db.exec(`VACUUM INTO '${cikti.replace(/'/g, "''")}'`);
    db.close();
    const o = ozet(cikti);
    console.log(`Yedek alındı: ${cikti} (${(statSync(cikti).size / 1024).toFixed(0)} KB, ${o.oneri} öneri, ${o.kisi} kişi, bütünlük: ${o.butunluk})`);
  } else if (komut === "dogrula" && arg) {
    console.log(JSON.stringify(ozet(resolve(arg)), null, 2));
  } else if (komut === "geri-yukle" && arg) {
    const kaynak = resolve(arg);
    const o = ozet(kaynak);
    if (o.butunluk !== "ok") throw Error("Yedek dosyası bozuk görünüyor: " + o.butunluk);
    const hedef = veritabani();
    for (const ek of ["", "-wal", "-shm"]) if (existsSync(hedef + ek)) renameSync(hedef + ek, hedef + ek + ".eski");
    copyFileSync(kaynak, hedef);
    console.log(`Geri yüklendi (${o.oneri} öneri, ${o.kisi} kişi). Önceki veri ${hedef}.eski olarak duruyor. Uygulamayı başlatın.`);
  } else {
    console.log("Kullanım: node kurulum/yedek.mjs al [klasör] | dogrula <dosya> | geri-yukle <dosya>");
    process.exit(komut ? 1 : 0);
  }
} catch (e) {
  console.error("HATA:", e.message);
  process.exit(1);
}
