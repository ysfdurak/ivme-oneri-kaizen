"""Eski kayıtların sayfa sayfa geldiği ekranlar, hepsini tek seferde yükleyen ekranlarla aynı mı? (27 Aralık 2026)

Demo alanında arşiv oluşmaz; bu yüzden öteki ekran testleri bu yolu görmez. Burada kurumun kendi alanı 400 öneriyle kurulur,
uygulama iki ayarla (arşivsiz, düşük eşikli) açılır, her rolde ekranların metni satır satır karşılaştırılır. 27 Aralık 2026'da
elle yapılan aynı karşılaştırma, birim testleri yeşilken listede ret gerekçesinin kaybolduğunu gösterdi.

Önce `pnpm build`. Kullanım: python tests/ekran/arsiv_testi.py [--kapi 8797]
"""
import zipfile
import re
import argparse, json, os, re, shutil, signal, socket, subprocess, sys, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright

KOK = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SIFRE = "Kaizen123!"
COGALT = r"""
const { DatabaseSync } = require('node:sqlite'), fs = require('fs'), path = require('path');
const bul = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => x.isDirectory() ? bul(path.join(d, x.name)) : x.name.endsWith('.sqlite') && !x.name.startsWith('metadata') ? [path.join(d, x.name)] : []);
const f = bul(process.argv[2]).find((x) => { const t = new DatabaseSync(x); try { return t.prepare("SELECT COUNT(*) n FROM ws_proposal WHERE ws='main'").get().n; } catch { return 0; } finally { t.close(); } });
const db = new DatabaseSync(f); const ps = db.prepare("SELECT data FROM ws_proposal WHERE ws='main'").all().map((x) => JSON.parse(x.data)), us = db.prepare('SELECT id,department,directorate FROM users').all();
let s = 5; const r = (n) => (s = (s * 1103515245 + 12345) % 2147483648) % n, KAPALI = ['Tamamlandı', 'Tamamlandı', 'Reddedildi', 'İptal edildi', 'Uygulanamadı'];
const ekle = db.prepare("INSERT INTO ws_proposal (ws,id,ord,rev,data) VALUES ('main',?,?,1,?)"), odul = db.prepare("INSERT INTO ws_reward (ws,id,pid,ord,rev,data) VALUES ('main',?,?,?,1,?)");
db.exec('BEGIN');
for (let i = 0; i < 400; i++) {
  const o = structuredClone(ps[r(ps.length)]), u = us[r(us.length)], t = new Date(Date.now() - (5 + r(1100)) * 864e5 - r(864e5)).toISOString();
  Object.assign(o, { id: `KZ-${t.slice(0, 4)}-${1000 + i}`, created: t, stageAt: new Date(Date.parse(t) + 4 * 864e5).toISOString(), author: u.id, department: u.department, directorate: u.directorate, title: o.title + ' ' + i, status: KAPALI[r(5)] });
  o.history = [{ at: t, actor: us[r(us.length)].id, text: o.status === 'Reddedildi' ? 'Ön değerlendirme ret gerekçesi: uygun bulunmadı ' + i : 'Öneri gönderildi' }];
  if (o.status === 'Tamamlandı') o.gain = { amount: 1000 * r(90), cost: 100 * r(20), period: ['Aylık', 'Yıllık', 'Tek seferlik'][r(3)], type: 'Parasal', approved: true, valid: true, approvedAt: o.stageAt };
  if (o.status === 'Reddedildi') o.rejectReason = 'Kapsam dışı';
  if (o.status === 'Uygulanamadı') o.notImplemented = { reason: 'Kaynak bulunamadı', note: 'not ' + i, at: t, by: u.id };
  if (r(9) === 0) o.anonymous = true;
  ekle.run(o.id, 100000 + i, JSON.stringify(o));
  if (o.status === 'Tamamlandı') odul.run('OD-' + i, o.id, i + 1, JSON.stringify({ id: 'OD-' + i, proposalId: o.id, created: o.stageAt.slice(0, 10), status: ['Ödendi', 'Ödendi', 'Reddedildi', 'Onay bekliyor'][r(4)], kind: 'amount', total: 500, ruleLabel: 'Başarı ödülü', recipients: [{ userId: u.id, value: 500 }], basis: { score: 60, net: 1 }, payrollPeriod: '2026-10' }));
}
db.exec("INSERT INTO users (id,username,name,department,directorate,role,manager,password,must_change,active) SELECT 'ik1','ik','İnci Kaya',department,directorate,'reward','',password,0,1 FROM users WHERE id='admin'");
db.exec("UPDATE users SET must_change=0; UPDATE workspace SET version=version+1 WHERE id='main'; COMMIT; PRAGMA wal_checkpoint(TRUNCATE)");
console.log(db.prepare("SELECT COUNT(*) n FROM ws_proposal WHERE ws='main'").get().n + ' öneri');
"""


def xlsx_satirlari(yol):
    """Dosya 29 Aralık 2026'dan beri gerçek Excel: ilk sayfanın satırları, hücre adresi olmadan, sıralı."""
    with zipfile.ZipFile(yol) as z:
        sayfa = z.read("xl/worksheets/sheet1.xml").decode()
    return sorted(re.sub(r' r="[A-Z]*\d+"', "", x) for x in re.findall(r"<row .*?</row>", sayfa, re.S))


class Sunucu:
    def __init__(self, veri, kapi, esik):
        self.kapi = kapi
        # Yarıda kesilen koşudan kalan sunucu aynı kapıdaysa test sessizce eski derlemeyi deniyordu (1 Ocak 2027).
        with socket.socket() as k:
            if k.connect_ex(("127.0.0.1", kapi)) == 0:
                raise SystemExit(f"{kapi} kapısında başka bir sunucu açık; kapat ya da --kapi ver.")
        self.ayar = tempfile.NamedTemporaryFile("w", suffix=".env", delete=False)
        self.ayar.write(f"IVME_VITRIN=0\nIVME_DEMO=1\nIVME_ARSIV_ESIK={esik}\nIVME_ARSIV_PENCERE=10\nIVME_DIZIN_ESIK={esik}\n")
        self.ayar.close()
        self.log = open(veri + ".log", "w")
        self.p = subprocess.Popen(
            ["node", "--import", "./scripts/sites-env.mjs", "./node_modules/wrangler/bin/wrangler.js", "dev", "--config", "dist/server/wrangler.json",
             "--local", "--persist-to", veri, "--ip", "127.0.0.1", "--inspector-port", "0", "--port", str(kapi), "--env-file", self.ayar.name],
            cwd=KOK, stdout=self.log, stderr=subprocess.STDOUT, start_new_session=True)

    def __enter__(self):
        for _ in range(90):
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{self.kapi}/api/auth", timeout=20).read()
                return self
            except Exception:
                time.sleep(1)
        print(open(self.log.name).read()[-3000:])
        raise SystemExit("Uygulama açılmadı")

    def __exit__(self, *_):
        os.killpg(self.p.pid, signal.SIGTERM)
        try:
            self.p.wait(15)
        except subprocess.TimeoutExpired:
            os.killpg(self.p.pid, signal.SIGKILL)
        os.unlink(self.ayar.name)


def gez(tarayici, adres, kullanici):
    """Rolün ekranlarını gezer; görünen metni ekran adıyla döner."""
    R, hata, istek = {}, [], []
    c = tarayici.new_context(viewport={"width": 1440, "height": 1000}, accept_downloads=True, locale="tr-TR", timezone_id="Europe/Istanbul")
    s = c.new_page()
    s.on("pageerror", lambda e: hata.append(str(e)))
    s.on("request", lambda r: istek.append(r.url) if "/api/arsiv" in r.url else None)
    s.goto(adres)
    s.locator("form input").first.fill(kullanici)
    s.locator("input[type=password]").fill(SIFRE)
    s.keyboard.press("Enter")
    s.wait_for_selector(".kpi-grid, .list-panel", timeout=60000)
    s.wait_for_timeout(1500)

    def bitti():
        s.wait_for_timeout(500)
        s.wait_for_function("() => !document.querySelector('.arsiv-notu') && !/aranıyor/.test(document.body.innerText)", timeout=90000)
        s.wait_for_timeout(250)

    def git(e):
        s.locator(f"[data-ekran={e}]").first.click()
        bitti()

    metin = lambda k: re.sub(r"\s+", " ", s.locator(k).first.inner_text()) if s.locator(k).count() else ""
    liste = lambda: [metin(".table-footer")] + s.eval_on_selector_all(".proposals-table tbody tr", "l => l.map(x => x.innerText.replace(/\\s+/g, ' '))")
    ekranlar = s.eval_on_selector_all("[data-ekran]", "l => [...new Set(l.map(x => x.dataset.ekran))]")
    if "overview" in ekranlar:
        git("overview")
        R["ana ekran"] = metin(".kpi-grid")
    git("list")
    R["sayaçlar"], R["liste 1"] = metin(".list-counts"), liste()
    for i in range(3):
        d = s.get_by_role("button", name="Sonraki")
        if d.is_enabled():
            d.click()
            bitti()
            R[f"liste {i + 2}"] = liste()
    for a in ["raf", "KZ-2024", "anonim", "yok böyle bir şey"]:
        s.get_by_label("Öneri ara").fill(a)
        bitti()
        R["arama: " + a] = liste()
    s.get_by_label("Öneri ara").fill("")
    bitti()
    for v in ["created:1", "title:1", "wait:-1", "created:-1"]:
        if s.locator(f'.sort-select option[value="{v}"]').count():
            s.select_option(".sort-select select", v)
            bitti()
            R["sıralama " + v] = liste()
    if s.get_by_role("button", name=re.compile("^Filtreler")).count():
        s.get_by_role("button", name=re.compile("^Filtreler")).click()
        R["süzgeç seçenekleri"] = s.eval_on_selector_all(".filters select", "l => l.map(x => [...x.options].map(o => o.text).join('|'))")
        s.locator(".filters select").first.select_option("Reddedildi")
        bitti()
        R["reddedilenler"] = liste()
    if s.get_by_role("button", name=re.compile("Excel'e aktar")).count():
        with s.expect_download(timeout=60000) as d:
            s.get_by_role("button", name=re.compile("Excel'e aktar")).click()
        R["indirilen liste"] = xlsx_satirlari(d.value.path())
    satir = s.locator(".proposals-table tbody tr button").last
    if satir.count():
        satir.click()
        s.wait_for_selector(".detail-tabs", timeout=20000)
        s.wait_for_timeout(500)
        R["ayrıntı"] = metin(".drawer")
        s.get_by_label("Detayı kapat").click()
    for e in ["dashboard", "reports", "recognition", "definitions", "rewards"]:
        if e in ekranlar:
            git(e)
            R[e] = metin("main")
    if "rewards" in ekranlar:
        s.get_by_role("tab", name=re.compile("^Ödendi")).click()
        s.wait_for_timeout(1000)
        while s.get_by_role("button", name="Daha fazla göster").count():
            s.get_by_role("button", name="Daha fazla göster").click()
            s.wait_for_timeout(600)
        R["ödenenler"] = metin("main")
    c.close()
    return R, hata, istek


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--kapi", type=int, default=8797)
    a.add_argument("--kullanicilar", default="admin,mudur,ik,calisan,on.degerlendirme")
    o = a.parse_args()
    kok = tempfile.mkdtemp(prefix="ivme-arsiv-")
    adres = f"http://127.0.0.1:{o.kapi}"
    kotu = 0
    try:
        with Sunucu(kok + "/a", o.kapi, 10**9):
            pass
        time.sleep(1)
        betik = kok + "/cogalt.cjs"
        open(betik, "w").write(COGALT)
        print(subprocess.run(["node", betik, kok + "/a"], check=True, capture_output=True, text=True).stdout.strip())
        shutil.copytree(kok + "/a", kok + "/b")
        with sync_playwright() as p:
            t = p.chromium.launch()
            sonuc = {}
            for ad, esik in (("a", 10**9), ("b", 15)):
                with Sunucu(f"{kok}/{ad}", o.kapi, esik):
                    sonuc[ad] = {k: gez(t, adres, k) for k in o.kullanicilar.split(",")}
                time.sleep(1)
            t.close()
        sayfali = 0
        for k in sonuc["a"]:
            (x, h1, i1), (y, h2, i2) = sonuc["a"][k], sonuc["b"][k]
            sayfali += bool(i2)
            for h in h1 + h2:
                kotu += 1
                print(f"✗ {k}: sayfa hatası {h}")
            if i1:
                kotu += 1
                print(f"✗ {k}: eşik altında eski kayıt istendi")
            for e in sorted(set(x) | set(y)):
                if x.get(e) != y.get(e):
                    kotu += 1
                    X, Y = json.dumps(x.get(e), ensure_ascii=False), json.dumps(y.get(e), ensure_ascii=False)
                    n = next((n for n in range(min(len(X), len(Y))) if X[n] != Y[n]), min(len(X), len(Y)))
                    print(f"✗ {k} · {e}\n    hepsi : …{X[max(0, n - 60):n + 120]}\n    sayfalı: …{Y[max(0, n - 60):n + 120]}")
            print(f"{k}: {len(x)} görünüm karşılaştırıldı, {len(i2)} eski kayıt isteği")
        # Hiç eski kayıt istenmediyse karşılaştırma iki aynı yolu ölçmüştür.
        if sayfali < 3:
            kotu += 1
            print(f"✗ eski kayıtlar yalnız {sayfali} rolde istendi; eşik ya da veri işlemiyor")
    finally:
        shutil.rmtree(kok, ignore_errors=True)
    print("Arşiv ekran testi geçti." if not kotu else f"{kotu} fark.")
    sys.exit(1 if kotu else 0)


if __name__ == "__main__":
    main()
