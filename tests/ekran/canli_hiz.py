#!/usr/bin/env python3
"""Canlıdaki işlem hızı: demo alanında 20 yorum yazar. Sırayla iki yol ölçülür: işlemden sonra durumu ayrıca
istemek (29 Aralık 2026 öncesi) ve durumu işlem yanıtında almak (ekranın yaptığı).
Kullanım: python3 tests/ekran/canli_hiz.py https://ivme.ysfdurak.com"""
import statistics
import sys

from playwright.sync_api import sync_playwright

ADRES = sys.argv[1].rstrip("/")
OLC = """async () => {
  const iste = (u, b) => fetch(u, b ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(b)} : {cache: 'no-store'});
  const tam = await (await iste('/api/state')).json();
  const id = tam.state.proposals.find((x) => x.status === 'Ön değerlendirme').id;
  let v = tam.version;
  // Ekranın gönderdiği sorgunun aynısı: yalnız değişen kayıtlar istenir (uygulama.tsx › durumSorgusu).
  const sorgu = () => 'v=' + v + (tam.uv ? '&uv=' + encodeURIComponent(tam.uv) : '');
  const sonuc = [];
  for (let i = 0; i < 20; i++) {
    const birlikte = i % 2 === 1;
    const t = performance.now();
    const r = await iste('/api/command', {action: 'comment', id, text: 'Hız ölçümü ' + i, version: v, ...(birlikte ? {yenile: sorgu()} : {})});
    const b = await r.json();
    const islem = performance.now() - t;
    const yer = (r.headers.get('cf-placement') || 'yok') + ' / ' + (r.headers.get('cf-ray') || '').split('-').pop();
    if (!r.ok) throw Error(r.status + ' ' + JSON.stringify(b).slice(0, 200));
    let toplam = islem;
    if (!birlikte) { await (await iste('/api/state?' + sorgu())).json(); toplam = performance.now() - t; }
    v = b.version;
    sonuc.push({birlikte, islem, toplam, durum: !!b.durum, yer});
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
ort = lambda birlikte, alan: round(statistics.median(x[alan] for x in o if x["birlikte"] == birlikte))
print(f"İki istekle (eski yol): işlem {ort(False, 'islem')} ms, durumla birlikte bekleme {ort(False, 'toplam')} ms")
print(f"Tek istekle (ekranın yolu): bekleme {ort(True, 'toplam')} ms")
print("Çalıştığı yer (cf-placement / giriş noktası):", sorted({x["yer"] for x in o}))
if not all(x["durum"] for x in o if x["birlikte"]):
    sys.exit("İşlem yanıtı yeni durumu taşımıyor: ekran ikinci isteği beklemek zorunda kalır.")
