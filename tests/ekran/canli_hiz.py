#!/usr/bin/env python3
"""Canlıdaki işlem hızı: demo alanında 10 yorum yazar, işlem ve durum isteğinin süresini ölçer.
İşlem yanıtı yeni durumu taşıyorsa (`durum`) kullanıcı yalnız işlemi bekler, taşımıyorsa ikisini.
Kullanım: python3 tests/ekran/canli_hiz.py https://ivme.ysfdurak.com"""
import statistics
import sys

from playwright.sync_api import sync_playwright

ADRES = sys.argv[1].rstrip("/")
OLC = """async () => {
  const iste = (u, b) => fetch(u, b ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(b)} : {cache: 'no-store'});
  let s = await (await iste('/api/state')).json();
  const p = s.state.proposals.find((x) => x.status === 'Ön değerlendirme');
  const sonuc = [];
  for (let i = 0; i < 10; i++) {
    let t = performance.now();
    const r = await iste('/api/command', {action: 'comment', id: p.id, text: 'Hız ölçümü ' + i, version: s.version});
    const b = await r.json();
    const islem = performance.now() - t;
    if (!r.ok) throw Error(r.status + ' ' + JSON.stringify(b).slice(0, 200));
    t = performance.now();
    s = await (await iste('/api/state')).json();
    sonuc.push({islem, durum: performance.now() - t, birlikte: !!b.durum});
  }
  return sonuc;
}"""
with sync_playwright() as pw:
    t = pw.chromium.launch()
    s = t.new_page(locale="tr-TR")
    s.route("**/olcum.ysfdurak.com/**", lambda r: r.abort())
    s.goto(ADRES + "/")
    s.wait_for_load_state("networkidle")
    kod = s.evaluate("() => fetch('/api/auth', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({action:'showcase', username:'admin'})}).then(r => r.status)")
    if kod != 200:
        sys.exit(f"Demo açılmadı: {kod}")
    o = s.evaluate(OLC)
    t.close()
bekleme = [x["islem"] + (0 if x["birlikte"] else x["durum"]) for x in o]
print("işlem ortanca", round(statistics.median(x["islem"] for x in o)), "ms · durum ortanca", round(statistics.median(x["durum"] for x in o)), "ms · yanıt durumu taşıyor:", o[0]["birlikte"])
print("KULLANICININ BEKLEDİĞİ ortanca", round(statistics.median(bekleme)), "ms · en uzun", round(max(bekleme)), "ms")
