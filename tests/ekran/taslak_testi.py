#!/usr/bin/env python3
"""Yeni öneri taslağı hiçbir yoldan kaybolmaz (1 Ocak 2027): yenileme, kapatıp açma, çöken sekme, iki sekme, çoğaltılmış sekme.

Yenilenen sayfa taslağı öteki sekmelere sorduktan sonra getiriyordu: form kısa süre boş duruyor, o arada yazılan ilk harf
taslağın üzerine kaydediliyordu. Burada form ekrana çıktığı anda okunur ve yazılır.
Kullanım: python tests/ekran/taslak_testi.py http://127.0.0.1:8799 [işlemci yavaşlatma katı]   (vitrin kipi)"""
import sys

from playwright.sync_api import sync_playwright

ADRES = sys.argv[1].rstrip("/")
YAVAS = int(sys.argv[2]) if len(sys.argv) > 2 else 1
hata = []


def denetle(kosul, ad, ek=""):
    print(("GEÇTİ " if kosul else "KALDI ") + ad + ("" if kosul else "  → " + str(ek)[:200]))
    if not kosul:
        hata.append(ad)


KUTU = ".proposal-form input[required]:not([type=radio]):not([type=checkbox])"
# Menü gelir gelmez "Yeni öneri"ye basar, form çizildiği anda başlığı okur; istenirse hemen bir harf ekler.
HEMEN = """([kutu, ek]) => new Promise(bitti => { let bas = 0; const bak = () => {
  const e = document.querySelector(kutu);
  if (e) { const ilk = e.value; if (ek) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, ilk + ek); e.dispatchEvent(new Event('input', {bubbles: true})); } return bitti(ilk); }
  const d = document.querySelector('[data-ekran=new]'); if (d && Date.now() - bas > 300) { bas = Date.now(); d.click(); }
  setTimeout(bak, 1); }; bak(); })"""
YAZ = "(e, m) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, m); e.dispatchEvent(new Event('input', {bubbles: true})); }"

with sync_playwright() as pw:
    t = pw.chromium.launch(args=["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"])

    def baglam():
        c = t.new_context(viewport={"width": 1366, "height": 900}, locale="tr-TR")
        c.set_default_timeout(30_000)
        s = sekme(c)
        s.goto(ADRES)
        s.evaluate("() => fetch('/api/auth', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'showcase', username: 'calisan'})})")
        return c, s

    def hazirla(s):
        if YAVAS > 1:
            s.context.new_cdp_session(s).send("Emulation.setCPUThrottlingRate", {"rate": YAVAS})
        return s

    sekme = lambda c: hazirla(c.new_page())
    hemen = lambda s, ek="": s.evaluate(HEMEN, [KUTU, ek])
    baslik = lambda s: s.locator(KUTU).first.input_value()

    def ac(s, ek=""):
        s.goto(ADRES, wait_until="commit")
        s.wait_for_load_state("domcontentloaded")
        return hemen(s, ek)

    def yaz(s, m):
        ac(s)
        s.wait_for_timeout(1200)
        s.locator(KUTU).first.evaluate(YAZ, m)
        s.wait_for_timeout(200)

    def bekle(s, m):
        """Devralınan taslak sekmeler arası sorudan sonra gelir."""
        try:
            s.wait_for_function("([k, m]) => document.querySelector(k)?.value === m", arg=[KUTU, m], timeout=8000)
        except Exception:
            pass
        return baslik(s)

    c, s = baglam()
    yaz(s, "Yenileme taslağı")
    ilk = ac(s)
    denetle(ilk == "Yenileme taslağı", "Yenileme: form çizildiği anda taslak ekranda", repr(ilk))
    ac(s, "!")
    s.wait_for_timeout(1500)
    ac(s)
    denetle(bekle(s, "Yenileme taslağı!") == "Yenileme taslağı!", "Yenileme: hemen yazılan harf taslağı silmez", repr(baslik(s)))

    s.close()
    s = sekme(c)
    ac(s)
    denetle(bekle(s, "Yenileme taslağı!") == "Yenileme taslağı!", "Kapatıp açma: taslak geri gelir", repr(baslik(s)))

    # Çöken sekme pagehide göndermez; yeni sekmede oturum deposu da yoktur.
    cokus = []
    s.on("crash", lambda *_: cokus.append(1))
    try:
        s.goto("chrome://crash", timeout=5000)
    except Exception:
        pass
    s2 = sekme(c)
    ac(s2, "Çöküşten sonra hemen yazılan")
    s2.wait_for_timeout(1500)
    s3 = sekme(c)
    ac(s3)
    s3.wait_for_timeout(1500)
    # Devralma yazıdan önce yetişirse yazı taslağa eklenir, sonra yetişirse eski taslak sıradaki sekmeye kalır.
    son = (baslik(s2), baslik(s3))
    denetle(bool(cokus) and son in (("Yenileme taslağı!Çöküşten sonra hemen yazılan", ""), ("Çöküşten sonra hemen yazılan", "Yenileme taslağı!")), "Çökme: eski taslak da yeni yazılan da durur", (cokus, son))
    c.close()

    # Çıkıp yenilemeden yeniden giren kişinin taslağı durur (denetim, 1 Ocak 2027); araya giren başka rol onu görmez.
    c, s = baglam()
    yaz(s, "Çıkıştan önceki taslak")
    def cik_gir(rol):
        s.evaluate("() => document.querySelector('[aria-label=\"Çıkış yap\"]').click()")
        s.locator(f"[data-rol={rol}]").click()
        s.locator("[data-ekran=new]").first.wait_for(state="attached")
        s.wait_for_timeout(1500)
        hemen(s)
    cik_gir("calisan")
    denetle(bekle(s, "Çıkıştan önceki taslak") == "Çıkıştan önceki taslak", "Çıkış ve aynı kişi: taslak durur", repr(baslik(s)))
    cik_gir("admin")
    denetle(baslik(s) == "", "Çıkış ve başka kişi: taslak ona görünmez", repr(baslik(s)))
    cik_gir("calisan")
    denetle(bekle(s, "Çıkıştan önceki taslak") == "Çıkıştan önceki taslak", "Araya başkası girince de taslak durur", repr(baslik(s)))
    # Cihaza yazılamayan taslak çıkışta sorulur
    s.evaluate("() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.startsWith('ivme-taslak-')) throw new DOMException('dolu', 'QuotaExceededError'); return o.call(this, k, v); }; }")
    s.locator(KUTU).first.evaluate(YAZ, "Yazılamayan taslak")
    s.wait_for_timeout(200)
    s.evaluate("() => document.querySelector('[aria-label=\"Çıkış yap\"]').click()")
    try:
        s.locator(".modal .danger").wait_for(timeout=5000)
        soru = True
    except Exception:
        soru = False
    denetle(soru, "Cihazda saklanamayan taslak varken çıkış sorulur")
    c.close()

    c, a = baglam()
    b = sekme(c)
    yaz(a, "A taslağı")
    ilk = ac(b)
    b.wait_for_timeout(1500)
    denetle(ilk == "" and baslik(b) == "", "İki sekme: açık sekmenin taslağı ötekine girmez", (ilk, baslik(b)))
    yaz(b, "B taslağı")
    denetle((ac(a), ac(b)) == ("A taslağı", "B taslağı"), "İki sekme: yenileyince ikisi de kendi taslağında", (baslik(a), baslik(b)))

    # Sekmeyi çoğaltmak oturum deposunu kopyalar: iki sekme aynı kimlikle açılır.
    with c.expect_page() as p:
        a.evaluate("u => void window.open(u)", ADRES)
    d = hazirla(p.value)
    d.wait_for_load_state("domcontentloaded")
    hemen(d)
    d.wait_for_timeout(2500)
    d.locator(KUTU).first.evaluate(YAZ, "Çoğaltılan sekmede değişti")
    d.wait_for_timeout(300)
    son = (ac(a), ac(d), ac(b))
    denetle(son == ("A taslağı", "Çoğaltılan sekmede değişti", "B taslağı"), "Çoğaltılmış sekme: iki taslak ayrılır", son)
    # Ayrılmadan, açılır açılmaz yazarsa da asıl sekmenin taslağı kalır.
    with c.expect_page() as p:
        a.evaluate("u => void window.open(u)", ADRES)
    e = hazirla(p.value)
    e.wait_for_load_state("domcontentloaded")
    hemen(e, " ve hemen ek")
    e.wait_for_timeout(2500)
    son = (ac(a), ac(e))
    denetle(son == ("A taslağı", "A taslağı ve hemen ek"), "Çoğaltılmış sekme: hemen yazılan asıl taslağı ezmez", son)
    t.close()
print("SONUÇ", f"KALDI {len(hata)}" if hata else "taslak testi geçti")
sys.exit(1 if hata else 0)
