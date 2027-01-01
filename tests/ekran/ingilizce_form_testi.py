#!/usr/bin/env python3
"""İngilizce arayüzde kayıt yapan formlar: seçilen değer veritabanına Türkçe koduyla gider (1 Ocak 2027).

Değeri yazılmamış <option> çevrilince değeri de çevriliyordu: öneri gönderme ve ret 400 alıyor, liste ve rapor süzgeci boş
dönüyordu. Ekran taraması formu açıyor ama göndermiyordu. Burada Türkçe verili kurum alanında, İngilizce ekranda her seçimli
form gerçekten gönderilir; sonunda veritabanı dosyası okunur, seçim alanlarında İngilizce değer aranır.
Önce `pnpm build`. Kullanım: python tests/ekran/ingilizce_form_testi.py [--kapi 8796]"""
import argparse
import glob
import json
import os
import re
import shutil
import sqlite3
import sys
import tempfile

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arsiv_testi import KOK, SIFRE, Sunucu  # noqa: E402

EN = json.load(open(os.path.join(KOK, "lib/i18n/en.json"), encoding="utf-8"))
DEMO = {k: v for grup in json.load(open(os.path.join(KOK, "lib/i18n/demo-en.json"), encoding="utf-8")).values() if isinstance(grup, dict) for k, v in grup.items()}
E = lambda tr: EN.get(tr, tr)
hatalar = []


def denetle(kosul, ad, ek=""):
    print(("GEÇTİ " if kosul else "KALDI ") + ad + ("" if kosul else "  → " + str(ek)[:400]), flush=True)
    if not kosul:
        hatalar.append(ad)


def main(adres, t, veri):
    c = t.new_context(viewport={"width": 1366, "height": 900}, locale="en-GB")
    c.set_default_timeout(20_000)
    s = c.new_page()
    s.on("pageerror", lambda e: denetle(False, "sayfa hatası", e))
    s.on("dialog", lambda d: d.accept())
    giden = []
    s.on("response", lambda r: giden.append((r.request.post_data_json or {}, r.status, "" if r.ok else r.text())) if r.url.endswith("/api/command") else None)
    api = lambda yol, govde=None: s.evaluate(
        "async ([y, g]) => { const r = await fetch(y, g ? {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(g)} : {}); return {s: r.status, b: await r.json().catch(() => ({}))} }", [yol, govde])
    durum = lambda: api("/api/state")["b"]
    oneri = lambda no: next(p for p in durum()["state"]["proposals"] if p["id"] == no)

    def yap(b):
        r = api("/api/command", {"version": durum()["version"], **b})
        if r["s"] != 200:
            raise AssertionError(f"{b['action']}: {r}")
        return r["b"]

    def gir(kisi):
        api("/api/auth", {"action": "logout"})
        r = api("/api/auth", {"username": kisi, "password": SIFRE})
        if not (r["b"].get("user") or {}).get("id"):
            r = api("/api/auth", {"username": kisi, "password": "YeniSifre-2026"})
        if (r["b"].get("user") or {}).get("mustChange"):
            api("/api/auth", {"action": "password", "oldPassword": SIFRE, "password": "YeniSifre-2026"})
        s.goto(adres + "/?lang=en")
        s.wait_for_selector(".sidebar nav button", state="attached")
        s.wait_for_timeout(600)

    def menu(ekran):
        s.evaluate("id => document.querySelector(`[data-ekran=${id}]`).click()", ekran)
        s.wait_for_timeout(700)

    def yenile():
        s.reload()
        s.wait_for_selector(".sidebar nav button", state="attached")
        s.wait_for_timeout(1000)

    def ac(no):
        s.goto(adres + "/?oneri=" + no)
        s.locator(".drawer h2").first.wait_for()
        s.wait_for_timeout(400)

    def sec(kutu, tr):
        """Ekranda İngilizcesini gören kişi gibi seçer; kutunun değeri Türkçe kod olmalı."""
        kutu.wait_for()
        yazilar = kutu.locator("option").all_inner_texts()
        ad = next((x for x in (E(tr), DEMO.get(tr, tr), tr) if x in yazilar), None)
        if ad is None:
            raise AssertionError(f"'{tr}' seçenekte yok: {yazilar[:12]}")
        kutu.select_option(label=ad)

    alan = lambda kap, ad: kap.get_by_label(re.compile(r"^\s*" + re.escape(E(ad)))).first
    modal = lambda: s.locator(".modal")
    tutar = lambda: modal().locator("input[inputmode=decimal]")

    def pencere(dugme):
        s.locator(".drawer").get_by_role("button", name=E(dugme), exact=True).first.click()
        modal().wait_for()
        s.wait_for_timeout(200)

    def gonder(ad):
        """Penceredeki kaydı gönderir; 200 almalı."""
        giden.clear()
        s.locator(".modal-footer button").last.click()
        for _ in range(60):
            if giden:
                break
            s.wait_for_timeout(150)
        tamam = bool(giden) and giden[-1][1] == 200
        denetle(tamam, ad + " kaydedilir", giden[-1] if giden else modal().inner_text()[-200:])
        if not tamam:
            s.keyboard.press("Escape")
        s.wait_for_timeout(400)
        return tamam

    def yeni(baslik, **k):
        """Öneri formunu doldurup gönderir."""
        gir("calisan")
        menu("new")
        m = s.locator("main")
        alan(m, "Önerine bir başlık ver *").fill(baslik)
        sec(alan(m, "Öneri hangi bölüme? *"), k.get("bolum", "Mal Kabul"))
        sec(alan(m, "İyileştirme alanı *"), k.get("alan", "Verimlilik"))
        if k.get("alt"):
            sec(alan(m, "Alt sınıf"), k["alt"])
        if k.get("yer"):
            sec(alan(m, "Lokasyon"), k["yer"])
        alan(m, "Şu anda ne oluyor? *").fill("Sorun: " + baslik + " konusunda her vardiyada yirmi dakika bekleniyor.")
        m.get_by_role("button", name=E("Devam et")).click()
        alan(m, "Çözüm önerin *").fill("Çözüm: " + baslik + " için yeni düzen kurulsun.")
        m.get_by_role("button", name=E("Devam et")).click()
        giden.clear()
        m.get_by_role("button", name=E("Öneriyi gönder")).click()
        for _ in range(60):
            if giden:
                break
            s.wait_for_timeout(150)
        denetle(bool(giden) and giden[-1][1] == 200, "öneri gönderilir: " + baslik, giden[-1:] or m.inner_text()[:200])
        if giden and giden[-1][1] == 200:
            return next(p["id"] for p in durum()["state"]["proposals"] if p["title"] == baslik)
        # Form çalışmıyorsa öteki formlar yine denensin.
        return yap({"action": "create", "title": baslik, "problem": "Sorun: " + baslik, "solution": "Çözüm: " + baslik, "operation": k.get("bolum", "Mal Kabul"), "category": k.get("alan", "Verimlilik")})["id"]

    s.goto(adres + "/?lang=en")
    gir("admin")
    yap({"action": "defineLocations", "locations": ["Rampa 3", "Kalite"]})  # ikincisi sözlükte de geçen bir ad
    ham = durum()
    kisi = {u["id"]: u["username"] for u in ham["users"]}
    sorumlu = lambda no: (gir("admin"), oneri(no)["owner"])[1]

    # 1) Öneri, düzeltme, kabul, kazanç, puan, aşamaya geri alma
    a = yeni("Rampa önünde palet bekleme alanı", yer="Kalite")
    gir("admin")
    p = oneri(a)
    denetle((p["operation"], p["category"], p["location"]) == ("Mal Kabul", "Verimlilik", "Kalite"), "öneride Türkçe kod durur", (p["operation"], p["category"], p["location"]))
    gir(kisi[p["owner"]])
    ac(a)
    pencere("Bölümü / alanı düzelt")
    sec(alan(modal(), "Bölüm *"), "Sevkiyat")
    sec(alan(modal(), "İyileştirme alanı *"), "Kalite")
    gonder("bölüm ve alan düzeltme")
    gir("admin")
    p = oneri(a)
    denetle((p["operation"], p["category"]) == ("Sevkiyat", "Kalite"), "düzeltmede Türkçe kod durur", (p["operation"], p["category"]))
    gir(kisi[p["owner"]])
    ac(a)
    pencere("Yönlendir")
    sec(alan(modal(), "Yeni bölüm"), "Toplama")
    modal().locator("textarea").last.fill("Konu toplama ekibini ilgilendiriyor.")
    gonder("başka bölüme yönlendirme")
    gir("admin")
    denetle(oneri(a)["operation"] == "Toplama", "yönlendirilen bölüm Türkçe", oneri(a)["operation"])
    gir(kisi[oneri(a)["owner"]])
    yap({"action": "accept", "id": a, "notDuplicate": "Farklı konu"})
    gir(kisi[sorumlu(a)])
    ac(a)
    pencere("Kabul et")
    tip = "Süreç geliştirme"
    sec(alan(modal(), "Öneri tipi *"), tip)
    gonder("bölüm kabulü ve öneri tipi")
    gir("admin")
    p = oneri(a)
    denetle(p.get("proposalType") == tip, "öneri tipi Türkçe", p.get("proposalType"))
    gir(kisi[p["owner"]])
    yap({"action": "addAction", "id": a, "title": "Alanı çiz", "owner": p["owner"], "due": "2099-12-01"})
    yap({"action": "actionUpdate", "id": a, "itemId": oneri(a)["actions"][0]["id"], "status": "Tamamlandı"})
    gir(kisi[sorumlu(a)])
    ac(a)
    pencere("Kazanç gir")
    sec(alan(modal(), "Kazanç türü"), "Zaman")
    denetle(tutar().count() == 0, "parasal olmayan türde tutar sorulmaz")
    sec(alan(modal(), "Kazanç türü"), "Parasal")
    tutar().first.press_sequentially("1500")
    sec(alan(modal(), "Hesaplama dönemi"), "Aylık")
    alan(modal(), "Hesaplama açıklaması *").fill("Ayda 20 iş günü, günde 20 dakika.")
    gonder("kazanç girişi")
    gir("admin")
    g = oneri(a).get("gain") or {}
    denetle((g.get("type"), g.get("period"), g.get("amount")) == ("Parasal", "Aylık", 1500), "kazanç türü ve dönemi Türkçe", g)
    if oneri(a)["gain"].get("evaluatorPending"):
        gir(kisi[oneri(a)["owner"]])
        ac(a)
        s.locator(".drawer").get_by_role("button", name=E("Kazancı onayla")).first.click()
        s.wait_for_timeout(1500)
    gir(kisi[sorumlu(a)])
    ac(a)
    pencere("Kazancı değiştir")
    sec(alan(modal(), "Hesaplama dönemi"), "Yıllık")
    alan(modal(), "Neden değiştiriyorsun? *").fill("Yıllık hesaplanmalı.")
    gonder("müdürün kazancı değiştirmesi")
    ac(a)
    s.locator(".drawer").get_by_role("button", name=E("Kazancı onayla")).first.click()
    s.wait_for_timeout(1500)
    gir("admin")
    p = oneri(a)
    denetle(p["status"] == "Puanlama" and p["gain"]["period"] == "Yıllık" and p["gain"]["approved"], "kazanç onaylandı, dönem Türkçe", (p["status"], p["gain"]))
    gir(kisi[p["owner"]])
    ac(a)
    pencere("Puanla ve tamamla")
    for olcut in modal().locator("[role=group]").all():
        olcut.locator("button").first.click()
    gonder("puanlama")
    gir("admin")
    denetle(oneri(a)["status"] == "Tamamlandı", "puanlanan öneri tamamlandı", oneri(a)["status"])
    ac(a)
    s.locator(".drawer .process-launcher").click()
    modal().get_by_role("button", name=re.compile("^" + re.escape(E("Aşamaya geri al")))).click()
    sec(alan(modal(), "Hedef aşama"), "Aksiyon planlama")
    modal().locator("textarea").last.fill("Yeniden planlanacak.")
    gonder("aşamaya geri alma")
    denetle(oneri(a)["status"] == "Aksiyon planlama", "geri alınan aşama Türkçe", oneri(a)["status"])

    # 2) Ret ve uygulanamama nedeni
    b = yeni("Kantin çay saati değişsin", bolum="Toplama", alan="Kalite")
    gir(kisi[sorumlu(b)])
    ac(b)
    pencere("Reddet")
    ret = "Kapsam dışı"
    sec(alan(modal(), "Ret nedeni *"), ret)
    modal().locator("textarea").last.fill("Bu konu zaten planda var.")
    gonder("ret")
    gir("admin")
    denetle((oneri(b)["status"], oneri(b).get("rejectReason")) == ("Reddedildi", ret), "ret nedeni Türkçe", (oneri(b)["status"], oneri(b).get("rejectReason")))
    gir(kisi[oneri(a)["owner"]])
    ac(a)
    pencere("Uygulanamadı olarak kapat")
    uyg = "Bütçe / yatırım onayı alınamadı"
    sec(alan(modal(), "Uygulanamama nedeni *"), uyg)
    modal().locator("textarea").last.fill("Bu yıl bütçe ayrılamadı.")
    gonder("uygulanamadı olarak kapatma")
    gir("admin")
    denetle((oneri(a).get("notImplemented") or {}).get("reason") == uyg, "uygulanamama nedeni Türkçe", oneri(a).get("notImplemented"))

    # 3) Süzgeçler: İngilizce adla seçilen alan kayıtları bulur
    menu("list")
    once = s.locator("main").inner_text().count("KZ-")
    for d in s.get_by_role("button", name=re.compile("^" + re.escape(E("Filtre")))).all():
        if d.is_visible():
            d.click()
            break
    sec(alan(s.locator("main"), "İyileştirme alanı"), "Kalite")
    s.wait_for_timeout(1500)
    denetle(0 < s.locator("main").inner_text().count("KZ-") <= once, "listede alan süzgeci kayıt bulur", once)
    menu("dashboard")
    bolum = s.locator("main label.field", has=s.locator("span", has_text=re.compile("^" + re.escape(E("Bölüm")) + "$"))).locator("select").first
    sec(bolum, "Toplama")
    denetle(bolum.input_value() == "Toplama", "panoda bölüm süzgeci Türkçe kodla çalışır", bolum.input_value())

    # 4) Tanımlar: kampanya, departmanın müdürlüğü; atama matrisi ve bölüm birleştirme
    menu("definitions")

    def bolumu(kimlik):
        s.evaluate("id => { for (let e = document.getElementById(id); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }", kimlik)
        s.wait_for_timeout(300)
        return s.locator("#" + kimlik)

    def bekle(ad, oku, istenen):
        for _ in range(60):
            if oku() == istenen:
                break
            s.wait_for_timeout(200)
        denetle(oku() == istenen, ad, (oku(), giden[-1:]))

    ayar = lambda: durum()["state"]["settings"]
    k = bolumu("tanim-kampanya")
    k.get_by_role("button", name=re.compile(re.escape(E("Kampanya ekle")))).click()
    satir = k.locator(".campaign-row").last
    satir.locator("input").first.fill("Kalite ayı")
    for i, gun in enumerate(("2099-01-01", "2099-01-31")):
        satir.locator("input[type=date]").nth(i).fill(gun)
    sec(satir.locator("select").nth(0), "Kalite")
    sec(satir.locator("select").nth(1), "Sevkiyat")
    s.evaluate("() => document.activeElement.blur()")
    bekle("kampanyanın alanı ve bölümü Türkçe", lambda: next(((x.get("category"), x.get("operation")) for x in ayar().get("campaigns", []) if x["title"] == "Kalite ayı"), None), ("Kalite", "Sevkiyat"))
    s.wait_for_timeout(1000)  # süren komut bitsin: bu sırada basılan "Uygula" yok sayılır
    o = bolumu("tanim-org")
    mud = ayar()["org"]["directorates"][-1]["name"]
    o.locator("button.text-button:has(svg.lucide-plus)").first.click()
    o.locator("table").first.locator("tbody tr").last.locator("input").first.fill("İade deposu")
    sec(o.locator("table").first.locator("tbody tr").last.locator("select"), mud)
    o.get_by_role("button", name=E("Uygula"), exact=True).click()
    bekle("departmanın müdürlüğü Türkçe", lambda: next((x["directorate"] for x in ayar()["org"]["departments"] if x["name"] == "İade deposu"), None), mud)
    qr = bolumu("tanim-qr")
    qr.locator("select").first.select_option(index=2)  # tek kart: bölüm ve lokasyon seçilir
    sec(qr.locator("select").nth(1), "Sevkiyat")
    denetle(qr.locator("select").nth(1).input_value() == "Sevkiyat", "QR kodunda bölüm Türkçe", qr.locator("select").nth(1).input_value())
    menu("matrix")
    s.locator(".kart-tablo tr", has_text=re.compile("Sevkiyat|" + re.escape(DEMO.get("Sevkiyat", "Sevkiyat")))).first.get_by_role("button", name=E("Düzenle")).click()
    modal().wait_for()
    sec(modal().locator("select").last, mud)
    gonder("atama matrisi")
    satir = next(x for x in durum()["state"]["matrix"] if x["operation"] == "Sevkiyat")
    denetle(satir.get("directorate") == mud, "matriste müdürlük Türkçe", satir)
    c_ = yap({"action": "operation", "operation": "Geçici Bölüm"})
    menu("overview")
    yenile()
    menu("matrix")
    s.locator(".kart-tablo tr", has_text="Geçici Bölüm").first.get_by_role("button", name=E("Birleştir / kapat")).click()
    modal().wait_for()
    sec(alan(modal(), "Açık öneriler hangi bölüme geçsin? *"), "Sevkiyat")
    gonder("bölüm birleştirme")
    denetle(ayar().get("mergedOperations", {}).get("Geçici Bölüm") == "Sevkiyat", "birleşen bölüm Türkçe", ayar().get("mergedOperations"))

    # 5) Kullanıcı: rol ve departman; direktörde direktörlük
    org = ayar()["org"]
    yap({"action": "defineOrg", "org": {**org, "levels": {**org["levels"], "division": True}, "divisions": [{"name": "Kalite", "group": ""}], "directorates": [{**d, "division": "Kalite"} for d in org["directorates"]]}})
    yenile()
    menu("users")
    s.get_by_role("button", name=re.compile(re.escape(E("Kullanıcı ekle")))).locator("visible=true").first.click()
    modal().wait_for()
    alan(modal(), "Ad soyad").fill("Derya Ak")
    alan(modal(), "Kullanıcı adı").fill("derya.ak")
    sec(alan(modal(), "Rol"), "Direktör")
    s.wait_for_timeout(300)
    sec(modal().locator("select", has=s.locator("option", has_text=re.compile("^(Kalite|Quality)$"))).first, "Kalite")
    gonder("direktör hesabı")
    u = next((x for x in durum()["users"] if x["username"] == "derya.ak"), {})
    denetle((u.get("role"), u.get("directorate")) == ("director", "Kalite"), "direktörlük Türkçe", u)
    if modal().count():
        s.keyboard.press("Escape")

    # 6) Eski sistemden aktarım: İngilizce başlık ve sabitlerle yapıştırılan satır
    yenile()
    menu("definitions")
    ak = bolumu("tanim-aktarim")
    ak.get_by_role("button", name=E("Aktarımı başlat")).click()
    satir = {"Eski no": "EN-1", "Öneri tarihi": "2025-02-01", "Başlık": "Old proposal", "Mevcut durum": "Old problem", "Çözüm önerisi": "Old solution", "Öneren kullanıcı adı": "calisan", "Bölüm": "Sevkiyat",
             "Öneri sınıfı": E("Kalite"), "Durum": E("Tamamlandı"), "Durum tarihi": "2025-03-01", "Kazanç türü": E("Parasal"), "Kazanç tutarı": "48,000", "Kazanç dönemi": E("Aylık"), "Puan": "70", "Anonim": E("Hayır")}
    ret_satiri = {**satir, "Eski no": "EN-2", "Durum": E("Uygulanamadı"), "Neden": E(uyg), "Kazanç türü": "", "Kazanç tutarı": "", "Kazanç dönemi": "", "Puan": ""}
    basliklar = [*satir, "Neden"]
    ak.locator("textarea").fill("\n".join("\t".join(x) for x in [[E(h) for h in basliklar], *[[y.get(h, "") for h in basliklar] for y in (satir, ret_satiri)]]))
    ak.get_by_role("button", name=E("Yapıştırılanı kontrol et")).click()
    ak.locator(".import-result, .error").first.wait_for()
    denetle(ak.locator(".error").count() == 0, "aktarım önizlemesi", ak.locator(".error").all_inner_texts())
    if ak.locator(".error").count() == 0:
        ak.locator(".import-result button.primary").click()
        s.wait_for_timeout(3000)
    gelen = {p.get("legacyNo"): p for p in durum()["state"]["proposals"] if p.get("legacyNo")}
    x = gelen.get("EN-1", {})
    denetle((x.get("status"), x.get("category"), (x.get("gain") or {}).get("type"), (x.get("gain") or {}).get("period"), (x.get("gain") or {}).get("amount")) == ("Tamamlandı", "Kalite", "Parasal", "Aylık", 48000), "aktarılan satır Türkçe kodla yazılır", x)
    denetle((gelen.get("EN-2", {}).get("notImplemented") or {}).get("reason") == uyg, "aktarılan neden Türkçe", gelen.get("EN-2"))

    # Tanınma'da departman satırı: Türkçe harfi olmayan "tamamlanan" ekran taramasından kaçıyordu
    menu("recognition")
    s.locator(".rec-depts li").first.wait_for()
    satirlar = s.locator(".rec-dept-head span").all_inner_texts()
    denetle(all(re.fullmatch(r"[\d.]+% · \d+/\d+ people( · \d+ completed)?", x) for x in satirlar), "Tanınma satırları İngilizce", satirlar)

    # 7) Bütün ekranlarda: değeri çevrilmiş seçenek kalmadı
    for ekran in ("list", "reports", "dashboard", "definitions", "matrix", "users"):
        menu(ekran)
        kotu = s.evaluate("() => [...document.querySelectorAll('select option')].filter(o => !o.hasAttribute('value')).map(o => o.text)")
        ceviri = [x for x in kotu if x in INGILIZCE]
        denetle(not ceviri, f"{ekran}: değeri çevrilmiş seçenek yok", ceviri[:8])
    c.close()


INGILIZCE = {v for k, v in EN.items() if v != k} - set(EN)


def veritabani(veri):
    """Kayıtların seçim alanlarında İngilizce değer yok: dosyadan okunur."""
    yol = next(f for f in glob.glob(veri + "/**/*.sqlite", recursive=True) if "metadata" not in os.path.basename(f) and tablo_var(f))
    d = sqlite3.connect(f"file:{yol}?mode=ro", uri=True)
    kotu = []
    SECIM = {"operation", "category", "subcategory", "status", "proposalType", "rejectReason", "reason", "type", "period", "directorate", "department", "lastActiveStage"}

    def gez(x, yer):
        if isinstance(x, dict):
            for k, v in x.items():
                if k in SECIM and isinstance(v, str) and v in INGILIZCE:
                    kotu.append((yer, k, v))
                gez(v, yer)
        elif isinstance(x, list):
            for v in x:
                gez(v, yer)

    n = 0
    for tablo in ("ws_proposal", "ws_doc", "ws_reward"):
        if d.execute("SELECT COUNT(*) FROM sqlite_master WHERE name=?", (tablo,)).fetchone()[0]:
            for (veri_,) in d.execute(f"SELECT data FROM {tablo}"):
                gez(json.loads(veri_), tablo)
                n += 1
    for r in d.execute("SELECT username,department,directorate,role FROM users"):
        gez(dict(zip(("username", "department", "directorate", "role"), r)), "users")
    d.close()
    denetle(n > 10 and not kotu, f"veritabanında İngilizce kod yok ({n} kayıt)", kotu[:10])


def kendi_yoneticisi(adres, t):
    """Kendi kendisinin yöneticisi görünen kişi Kullanıcılar'da uyarıyla çıkar, düzeltilince uyarı kalkar (1 Ocak 2027 kararı)."""
    for dil, yazi in (("tr", "1 kişi kendi kendisinin yöneticisi görünüyor."), ("en", "1 person is set as their own manager.")):
        c = t.new_context(viewport={"width": 1366, "height": 900}, locale="en-GB" if dil == "en" else "tr-TR")
        c.set_default_timeout(20_000)
        s = c.new_page()
        s.goto(adres + "/?lang=" + dil)
        s.evaluate("async p => { await fetch('/api/auth', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({username:'admin', password:p})}) }", "YeniSifre-2026")
        s.goto(adres + "/?lang=" + dil)
        s.wait_for_selector(".sidebar nav button", state="attached")
        s.evaluate("() => document.querySelector('[data-ekran=users]').click()")
        kutu = s.locator(".kendi-yoneticisi")
        kutu.wait_for()
        metin = kutu.inner_text()
        denetle(yazi in metin and ("Düzenle" if dil == "tr" else "Edit") in metin, f"Kullanıcılar: kendi yöneticisi olan kişi uyarısı ({dil})", metin)
        kutu.get_by_role("button").first.click()
        s.wait_for_timeout(500)
        satir = s.locator(".kart-tablo tbody tr")
        denetle(satir.count() == 1, f"uyarıdaki ad kişiyi listede bulur ({dil})", satir.count())
        if dil == "en":
            satir.get_by_role("button", name=E("Düzenle")).first.click()
            s.locator(".modal").wait_for()
            secici = s.locator(".modal .person-picker").last
            secici.locator(".person-chip button").click()
            secici.get_by_role("combobox").click()
            secici.get_by_role("option").first.click()
            s.locator(".modal-footer button").last.click()
            kutu.wait_for(state="detached")
            denetle(True, "yönetici düzeltilince uyarı kalkar")
        c.close()


def tablo_var(f):
    try:
        d = sqlite3.connect(f"file:{f}?mode=ro", uri=True)
        return d.execute("SELECT COUNT(*) FROM ws_proposal").fetchone()[0] > 0
    except sqlite3.Error:
        return False


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--kapi", type=int, default=8796)
    a = a.parse_args()
    veri = tempfile.mkdtemp(prefix="ivme-en-form-")
    try:
        with Sunucu(veri, a.kapi, 1500), sync_playwright() as pw:
            t = pw.chromium.launch(args=["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"])
            main(f"http://127.0.0.1:{a.kapi}", t, veri)
            veritabani(veri)
            t.close()
        # Formdan ve dosyadan artık girilemeyen eski kayıt: sunucu kapalıyken veritabanına yazılır
        yol = next(f for f in glob.glob(veri + "/**/*.sqlite", recursive=True) if "metadata" not in os.path.basename(f) and tablo_var(f))
        with sqlite3.connect(yol) as d:
            d.execute("UPDATE users SET manager=id WHERE id='operasyon'")
        d.close()
        with Sunucu(veri, a.kapi, 1500), sync_playwright() as pw:
            t = pw.chromium.launch(args=["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"])
            kendi_yoneticisi(f"http://127.0.0.1:{a.kapi}", t)
            t.close()
    finally:
        shutil.rmtree(veri, ignore_errors=True)
    if hatalar:
        sys.exit(f"{len(hatalar)} hata")
    print("İngilizce arayüzde formlar Türkçe kodla kaydediyor.")
