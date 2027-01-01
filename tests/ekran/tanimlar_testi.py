#!/usr/bin/env python3
"""Tanımlar tek sekmede: her değişiklik bir kez yazılır, ekran sunucudaki kaydı gösterir (1 Ocak 2027).

Sunucu kaydederken boşluğu kırpar, sayıyı çevirir, yeni maddeye kimlik verir. Ekran bunu başkasının değişikliği sanıp kendi
yazdığıyla birleştirince kural ikiye katlanıyor, ikinci "Uygula" onu sunucuya da yazıyordu.
Kullanım: python tests/ekran/tanimlar_testi.py http://127.0.0.1:8799 [işlemci yavaşlatma katı]   (vitrin kipi)"""
import re
import sys

from playwright.sync_api import sync_playwright

ADRES = sys.argv[1].rstrip("/")
YAVAS = int(sys.argv[2]) if len(sys.argv) > 2 else 1
hata = []


def denetle(kosul, ad, ek=""):
    print(("GEÇTİ " if kosul else "KALDI ") + ad + ("" if kosul else "  → " + str(ek)[:300]))
    if not kosul:
        hata.append(ad)


with sync_playwright() as pw:
    t = pw.chromium.launch(args=["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"])
    c = t.new_context(viewport={"width": 1366, "height": 900}, locale="tr-TR")
    c.set_default_timeout(15_000)
    s = c.new_page()
    s.on("pageerror", lambda e: denetle(False, "sayfa hatası", e))
    s.on("dialog", lambda d: d.accept())
    istek = []
    s.on("request", lambda r: istek.append(r.post_data_json.get("action")) if r.url.endswith("/api/command") and r.method == "POST" else None)
    if YAVAS > 1:
        c.new_cdp_session(s).send("Emulation.setCPUThrottlingRate", {"rate": YAVAS})
    s.goto(ADRES)
    s.evaluate("() => fetch('/api/auth', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'showcase', username: 'admin'})})")
    s.goto(ADRES)
    s.wait_for_selector(".sidebar nav button", state="attached")
    s.wait_for_timeout(800)
    s.evaluate("() => document.querySelector('[data-ekran=definitions]').click()")
    ayar = lambda: s.evaluate("() => fetch('/api/state').then(r => r.json()).then(r => r.state.settings)")

    def bolum(kimlik):
        s.evaluate("id => { for (let e = document.getElementById(id); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }", kimlik)
        s.wait_for_timeout(250)
        return s.locator("#" + kimlik)

    def degerler(k):
        return k.locator("input, textarea, select").evaluate_all("l => l.filter(e => !['checkbox', 'radio', 'date'].includes(e.type)).map(e => e.value)")

    def sakin(k, ad, n=1):
        """Bir değişiklik n kayıt isteği eder; sonrasında kendiliğinden yeni istek çıkmaz."""
        for _ in range(60):
            if len(istek) >= n and k.locator(".kayit-durumu", has_text="Kaydedildi").count():
                break
            s.wait_for_timeout(150)
        s.wait_for_timeout(2500)
        denetle(len(istek) == n and k.locator(".kayit-durumu", has_text="Kaydedildi").count() == 1, f"{ad}: {n} kayıt, sonra sessiz", (istek, k.locator(".kayit-durumu").all_inner_texts()))

    def dene(ad, f):
        istek.clear()
        try:
            f()
        except Exception as e:
            denetle(False, ad, str(e).split("\n")[0])

    def liste(kimlik, anahtar, ad):
        def f():
            k = bolum(kimlik)
            k.get_by_role("button", name="Madde ekle").click()
            kutu = k.locator(".def-items li input:not([type=checkbox])").last
            kutu.fill("Deneme maddesi  ")
            kutu.blur()
            sakin(k, ad)
            adlar = lambda: [x["name"] for x in ayar()["lists"][anahtar]]
            denetle(adlar().count("Deneme maddesi") == 1 and degerler(k).count("Deneme maddesi") == 1, f"{ad}: madde sunucuda ve ekranda bir kez", (adlar(), degerler(k)))
            istek.clear()
            kutu = k.locator(".def-items li input:not([type=checkbox])").last
            kutu.fill("Adı değişen madde")
            kutu.blur()
            sakin(k, ad + ", yeniden adlandırma")
            denetle(adlar().count("Adı değişen madde") == 1 and "Deneme maddesi" not in adlar() and degerler(k).count("Adı değişen madde") == 1, f"{ad}: ad değişince tek madde kalır", (adlar(), degerler(k)))
            istek.clear()
            k.get_by_role("button", name="Geri al").click()
            s.wait_for_timeout(2500)
            denetle(adlar().count("Deneme maddesi") == 1 and "Adı değişen madde" not in adlar(), f"{ad}: Geri al önceki adı getirir", adlar())
        dene(ad, f)

    for x in (("tanim-siniflar", "categories", "Öneri sınıfları"), ("tanim-tipler", "proposalTypes", "Öneri tipleri"), ("tanim-ret", "rejectReasons", "Ret nedenleri"),
              ("tanim-uygulanamama", "notImplementedReasons", "Uygulanamama nedenleri"), ("tanim-kazanc-turu", "gainTypes", "Kazanç türleri")):
        liste(*x)

    def lokasyon():
        k = bolum("tanim-lokasyonlar")
        k.get_by_label("Yeni lokasyon").fill("  Deneme rafı ")
        k.get_by_role("button", name="Ekle").click()
        sakin(k, "Lokasyonlar")
        denetle(ayar()["locations"].count("Deneme rafı") == 1, "Lokasyonlar: bir kez yazılır", ayar()["locations"])
    dene("Lokasyonlar", lokasyon)

    def esanlam():
        k = bolum("tanim-esanlam")
        y = k.locator("textarea").first
        y.fill(y.input_value() + "\nforklift ,  istif makinesi \n")
        y.blur()
        sakin(k, "Eş anlamlılar")
        denetle(ayar()["synonyms"].count(["forklift", "istif makinesi"]) == 1 and y.input_value().count("istif makinesi") == 1, "Eş anlamlılar: bir kez yazılır, ekran kayıttaki hâlini gösterir", (ayar()["synonyms"][-2:], y.input_value()[-60:]))
    dene("Eş anlamlılar", esanlam)

    def kampanya():
        k = bolum("tanim-kampanya")
        once = len(ayar().get("campaigns") or [])
        k.get_by_role("button", name="Kampanya ekle").click()
        e = k.get_by_label(re.compile(r"^\s*Ad \*")).last
        e.fill("Deneme kampanyası ")
        e.blur()
        sakin(k, "Kampanyalar")
        adlar = [x["title"] for x in ayar()["campaigns"]]
        denetle(len(adlar) == once + 1 and adlar.count("Deneme kampanyası") == 1 and degerler(k).count("Deneme kampanyası") == 1, "Kampanyalar: bir kez yazılır", (adlar, degerler(k)))
    dene("Kampanyalar", kampanya)

    def sure():
        k = bolum("tanim-sure")
        e = k.locator("input[type=number], input[inputmode]").first
        e.fill("9")
        e.blur()
        sakin(k, "Hedef süreler")
        denetle(9 in ayar()["targetDays"].values() and e.input_value() == "9", "Hedef süreler: yazılır ve ekranda kalır", (ayar()["targetDays"], e.input_value()))
    dene("Hedef süreler", sure)

    def eposta():
        k = bolum("tanim-eposta")
        e = k.locator("input[type=number], input[inputmode]").first
        e.fill("7")
        e.blur()
        sakin(k, "E-posta bildirimleri")
        denetle(ayar()["notify"]["escalateAfterDays"] == 7 and e.input_value() == "7", "E-posta bildirimleri: yazılır ve ekranda kalır", ayar()["notify"])
    dene("E-posta bildirimleri", eposta)

    # --- "Uygula" ile kaydedilenler
    def uygula(k, ad):
        istek.clear()
        d = k.get_by_role("button", name=re.compile("uygula$", re.I)).first
        d.click()
        for _ in range(60):
            if istek and k.locator(".uygula-farklar").count() == 0:
                break
            s.wait_for_timeout(100)
        s.wait_for_timeout(1200)
        denetle(len(istek) == 1 and k.locator(".uygula-farklar").count() == 0 and d.is_disabled(), f"{ad}: bir kez kaydeder, fark kapanır", (istek, k.locator(".uygula-farklar").all_inner_texts(), s.locator(".error").all_inner_texts()))

    def odul():
        k = bolum("tanim-odul")
        kurallar = lambda: [r["label"] for r in ayar()["rewards"]["rules"]]
        satir = lambda: k.get_by_label(re.compile(r"^Kural \d+ ödül adı")).count()
        n = len(kurallar())
        k.get_by_label("Kural 1 değer").fill("2")
        uygula(k, "Ödül, tutar değişikliği")
        denetle(ayar()["rewards"]["rules"][0]["value"] == 2 and len(kurallar()) == satir() == n, "Ödül: tutar yazılır, kural sayısı aynı", (kurallar(), satir()))
        for tur in (1, 2):
            k.get_by_role("button", name="Kural ekle").click()
            k.get_by_label(f"Kural {n + tur} ödül adı").fill(f"Deneme ödülü {tur} ")
            uygula(k, f"Ödül, {tur}. kural ekleme")
            denetle(kurallar().count(f"Deneme ödülü {tur}") == 1 and len(kurallar()) == satir() == n + tur, f"Ödül: {tur}. kural sunucuda ve ekranda bir kez", (kurallar(), satir()))
        k.get_by_role("button", name="Uygulananı geri al").click()
        s.wait_for_timeout(2000)
        denetle(len(kurallar()) == satir() == n + 1, "Ödül: geri al son kuralı kaldırır", (kurallar(), satir()))
    dene("Ödül kuralları", odul)

    def org():
        k = bolum("tanim-org")
        adlar = lambda: [d["name"] for d in ayar()["org"]["departments"]]
        k.get_by_role("button", name="Departman ekle").click()
        k.get_by_label("Departman adı").last.fill("Deneme bölümü  ")
        k.locator(".level-table").first.locator("tbody tr").last.locator("select").select_option(index=1)
        uygula(k, "Organizasyon, sonda boşluk")
        denetle(adlar().count("Deneme bölümü") == 1 and [x.strip() for x in degerler(k)].count("Deneme bölümü") == 1, "Organizasyon: departman sunucuda ve ekranda bir kez", (adlar(), degerler(k)))
    dene("Organizasyon", org)

    def puan():
        k = bolum("tanim-puan")
        e = k.get_by_label("Ölçüt 1 açıklaması")
        e.fill("Deneme açıklaması ")
        uygula(k, "Puan tablosu")
        olcut = ayar()["scoring"]["criteria"]
        denetle([x.get("description") or x.get("hint") or x.get("note") for x in olcut].count("Deneme açıklaması") == 1 and len(olcut) == k.get_by_label(re.compile(r"^Ölçüt \d+ adı")).count(), "Puan tablosu: ölçütler bir kez", [list(x.items())[:3] for x in olcut])
    dene("Puan tablosu", puan)
    t.close()
print("SONUÇ", f"KALDI {len(hata)}" if hata else "tanımlar testi geçti")
sys.exit(1 if hata else 0)
