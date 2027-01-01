#!/usr/bin/env python3
"""Ekranda yapılan kaydın sessizce kaybolduğu ya da yanlış kişinin adına gittiği iki durum (1 Ocak 2027).

1) Başka bir kayıt sürerken basılan "Uygula" hiç gönderilmiyordu: ekran "kaydedildi" de demiyor, hata da vermiyordu. Yeni
   kampanya da durmadan yeniden kaydediliyor, "Uygula"ya sıra bırakmıyordu. Yavaş bağlantı taklit edilir: süren kaydın isteği tutulur, o sırada "Uygula"ya basılır, istek bırakılınca ikisi de kayıtlı olmalı.
2) Oturum çerezi sekmeler arasında ortaktır: öteki sekmede başka hesapla girilince bu sekmede yazılan öneri yeni kişinin adına
   açılıyordu. Öneri açılmamalı, yazılan ekranda kalmalı; aynı hesaba dönülünce gönderilebilmeli.
Önce `pnpm build`. Kullanım: python tests/ekran/kayit_kaybi_testi.py [--kapi 8795]"""
import argparse
import os
import re
import shutil
import sys
import tempfile

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arsiv_testi import SIFRE, Sunucu  # noqa: E402

YENI = "YeniSifre-2026"
hatalar = []


def denetle(kosul, ad, ek=""):
    print(("GEÇTİ " if kosul else "KALDI ") + ad + ("" if kosul else "  → " + str(ek)[:400]), flush=True)
    if not kosul:
        hatalar.append(ad)


def api(s, yol, govde=None):
    return s.evaluate(
        "async ([y, g]) => { const r = await fetch(y, g ? {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(g)} : {}); return {s: r.status, b: await r.json().catch(() => ({}))} }", [yol, govde])


def gir(s, kisi):
    api(s, "/api/auth", {"action": "logout"})
    for sifre in (YENI, SIFRE):
        u = api(s, "/api/auth", {"username": kisi, "password": sifre})["b"].get("user")
        if u:
            break
    if u.get("mustChange"):
        api(s, "/api/auth", {"action": "password", "oldPassword": SIFRE, "password": YENI})
    return u["id"]


def ekran(s, ad):
    s.reload()
    s.wait_for_selector(".sidebar nav button", state="attached")
    s.evaluate("id => document.querySelector(`[data-ekran=${id}]`).click()", ad)


def bekle(s, oku, sn=12):
    for _ in range(sn * 5):
        if oku():
            return True
        s.wait_for_timeout(200)
    return bool(oku())


def sirada_kayit(adres, t):
    s = t.new_page()
    s.goto(adres + "/")
    gir(s, "admin")
    ekran(s, "definitions")
    s.locator("#tanim-kampanya").wait_for(state="attached")
    s.locator("#tanim-org").wait_for(state="attached")
    s.evaluate("() => { for (const id of ['tanim-kampanya', 'tanim-org']) for (let e = document.getElementById(id); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }")
    ayar = lambda: api(s, "/api/state")["b"]["state"]["settings"]
    tutulan, giden = [], []
    s.on("request", lambda r: giden.append(r.post_data_json["action"]) if r.url.endswith("/api/command") else None)
    s.route("**/api/command", lambda r: r.continue_() if tutulan else tutulan.append(r))
    k = s.locator("#tanim-kampanya")
    k.get_by_role("button", name=re.compile("Kampanya ekle")).click()
    satir = k.locator(".campaign-row").last
    satir.locator("input").first.fill("Yavaş ağ kampanyası")
    for i, gun in enumerate(("2099-01-01", "2099-01-31")):
        satir.locator("input[type=date]").nth(i).fill(gun)
    s.evaluate("() => document.activeElement.blur()")
    denetle(bekle(s, lambda: tutulan), "kampanya kaydı yolda", giden)
    o = s.locator("#tanim-org")
    o.locator("button.text-button:has(svg.lucide-plus)").first.click()
    o.locator("table").first.locator("tbody tr").last.locator("input").first.fill("İade deposu")
    o.locator("table").first.locator("tbody tr").last.locator("select").select_option(index=1)
    o.get_by_role("button", name="Uygula", exact=True).click()
    s.wait_for_timeout(700)
    denetle(giden == ["defineCampaigns"], "ikinci kayıt birincisi bitmeden gitmez", giden)
    tutulan[0].continue_()
    denetle(bekle(s, lambda: any(x["name"] == "İade deposu" for x in ayar()["org"]["departments"])), 'kayıt sürerken basılan "Uygula" sırası gelince kaydedilir', giden)
    denetle(any(x["title"] == "Yavaş ağ kampanyası" for x in ayar().get("campaigns", [])), "süren kayıt da yazıldı", giden)
    s.wait_for_timeout(1500)
    denetle(giden == ["defineCampaigns", "defineOrg"], "her kayıt bir kez gider", giden)
    s.close()


def hesap_degisimi(adres, t):
    a, b = t.new_page(), t.new_page()
    a.goto(adres + "/")
    ilk = gir(a, "calisan")
    ekran(a, "new")
    m = a.locator("main")
    baslik = "İki hesap denemesi"
    alan = lambda ad: m.get_by_label(re.compile(r"^\s*" + re.escape(ad))).first
    alan("Önerine bir başlık ver").fill(baslik)
    alan("Öneri hangi bölüme?").select_option("Sevkiyat")
    alan("İyileştirme alanı").select_option("Kalite")
    alan("Şu anda ne oluyor?").fill("Her vardiyada yirmi dakika etiket aranıyor.")
    m.get_by_role("button", name="Devam et").click()
    alan("Çözüm önerin").fill("Etiketler raf başına konsun, böylece arama biter.")
    m.get_by_role("button", name="Devam et").click()
    b.goto(adres + "/")
    gir(b, "admin")
    oneriler = lambda: [p["author"] for p in api(b, "/api/state")["b"]["state"]["proposals"] if p["title"] == baslik]
    gonder = m.get_by_role("button", name="Öneriyi gönder")
    gonder.click()
    uyari = a.get_by_role("alert").filter(has_text="başka bir hesapla giriş yapıldı")
    denetle(bekle(a, lambda: uyari.count() or oneriler()), "hesap değişince sonuç ekranda")
    denetle(oneriler() == [], "öneri yeni kişinin adına açılmaz", oneriler())
    denetle(uyari.count() > 0 and a.get_by_role("button", name="Sayfayı yenile").count() == 1, "sekme durumu ve ne yapılacağını söyler", m.inner_text()[:300])
    denetle(baslik in m.inner_text() or gonder.count() == 1, "yazılan ekranda kalır", m.inner_text()[:300])
    gir(b, "calisan")
    if gonder.count():
        gonder.click()
    denetle(bekle(a, lambda: oneriler()) and oneriler() == [ilk], "aynı hesaba dönülünce öneri kendi adına gider", oneriler())
    denetle(bekle(a, lambda: uyari.count() == 0), "uyarı kalkar")
    a.close()
    b.close()


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--kapi", type=int, default=8795)
    p = p.parse_args()
    veri = tempfile.mkdtemp(prefix="ivme-kayit-")
    try:
        with Sunucu(veri, p.kapi, 1500), sync_playwright() as pw:
            t = pw.chromium.launch(args=["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"])
            for dene in (sirada_kayit, hesap_degisimi):
                c = t.new_context(viewport={"width": 1366, "height": 900}, locale="tr-TR")
                c.set_default_timeout(20_000)
                try:
                    dene(f"http://127.0.0.1:{p.kapi}", c)
                except Exception as e:  # noqa: BLE001
                    denetle(False, dene.__name__, e)
                c.close()
            t.close()
    finally:
        shutil.rmtree(veri, ignore_errors=True)
    if hatalar:
        sys.exit(f"{len(hatalar)} hata")
    print("Süren kayıt sırasında basılan kaydet kaybolmuyor; başka hesaba geçilince öneri yanlış kişinin adına açılmıyor.")
