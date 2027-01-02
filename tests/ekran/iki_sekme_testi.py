#!/usr/bin/env python3
"""Aynı kayıt iki sekmede açıkken hiçbir pencere öteki sekmenin yazdığını geri almaz (1 Ocak 2027).

Ekran 30 saniyede bir ve sekmeye dönünce yenilenir, açık pencere eski metinde kalır. B sekmesi önce yenilenir, sonra yalnız bir
alanı değiştirip kaydeder: A'nın yazdığı kalmalı. Aynı alan iki yerde değiştiyse B durur, iletisi o değeri söyler, yazdığı kalır.
Kullanım: python tests/ekran/iki_sekme_testi.py http://127.0.0.1:8799   (vitrin kipi)"""
import re
import sys

from playwright.sync_api import sync_playwright

ADRES = sys.argv[1].rstrip("/")
hata = []


def denetle(kosul, ad, ek=""):
    print(("GEÇTİ " if kosul else "KALDI ") + ad + ("" if kosul else "  → " + str(ek)[:260]))
    if not kosul:
        hata.append(ad)


API = "async b => { const v = (await (await fetch('/api/state')).json()).version; const r = await fetch('/api/command', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({version: v, ...b})}); return [r.status, await r.json()]; }"

with sync_playwright() as pw:
    t = pw.chromium.launch(args=["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"])
    c = t.new_context(viewport={"width": 1366, "height": 900}, locale="tr-TR")
    c.set_default_timeout(15_000)

    def sekme():
        s = c.new_page()
        s.on("pageerror", lambda e: denetle(False, "sayfa hatası", e))
        s.on("dialog", lambda d: d.accept())
        return s

    A, B = sekme(), sekme()
    A.goto(ADRES)
    kisi = lambda u: A.evaluate("u => fetch('/api/auth', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'showcase', username: u})}).then(r => r.status)", u)
    durum = lambda: A.evaluate("() => fetch('/api/state').then(r => r.json()).then(r => r.state)")
    oneri = lambda i: next(p for p in durum()["proposals"] if p["id"] == i)

    def a(**b):
        """A sekmesi kaydeder."""
        r = A.evaluate(API, b)
        if r[0] != 200:
            raise SystemExit(f"hazırlık: {b['action']} {r}")
        return r[1].get("id")

    def ac(i, s=B):
        s.goto(ADRES + "/?oneri=" + i)
        s.locator(".drawer h2").first.wait_for()
        s.wait_for_timeout(400)

    def ekran(ad, s=B):
        s.goto(ADRES)
        s.wait_for_selector(".sidebar nav button", state="attached")
        s.wait_for_timeout(400)
        s.evaluate("id => document.querySelector(`[data-ekran=${id}]`).click()", ad)
        s.wait_for_timeout(500)

    def pencere(dugme, s=B):
        s.locator(".drawer").get_by_role("button", name=dugme, exact=True).first.click()
        s.locator(".modal").wait_for()
        s.wait_for_timeout(150)

    alan = lambda ad, s=B: s.locator(".modal").get_by_label(re.compile(r"^\s*" + re.escape(ad))).first

    def yenile(s=B):
        with s.expect_response(lambda r: "/api/state" in r.url):
            s.evaluate("() => window.dispatchEvent(new Event('focus'))")
        s.wait_for_timeout(300)

    def kaydet(s=B):
        s.locator(".modal-footer button").last.click()
        s.wait_for_timeout(1200)

    acik = lambda s=B: s.locator(".modal").count() > 0
    ileti = lambda s=B: " ".join(s.locator(".modal .error").all_inner_texts())

    def dene(ad, f):
        try:
            f()
        except SystemExit as e:
            denetle(False, ad, e)
        except Exception as e:
            denetle(False, ad, str(e).split("\n")[0])

    kisi("admin")
    adlar = {u["id"]: u["username"] for u in A.evaluate("() => fetch('/api/state').then(r => r.json()).then(r => r.users)")}

    def sahip(i):
        """İşi bekleyen kişi olarak devam eder (aynı kişi hem girip hem onaylayamaz)."""
        kisi("admin")
        kisi(adlar[oneri(i)["owner"]])

    def yeni(baslik, asama="", bolum="Mal Kabul"):
        """Öneriyi istenen aşamaya kadar, her adımda işin sahibi olarak getirir."""
        kisi("calisan")
        i = a(action="create", title=baslik, problem="Etiketler soluk, okunmuyor", solution="Yılda bir yenilensin", operation=bolum, category="Kalite")
        sahip(i)
        if not asama:
            return i
        a(id=i, action="accept", notDuplicate="başka konu", note=""); sahip(i)
        if asama == "bolum":
            return i
        a(id=i, action="accept", proposalType=tip)
        a(id=i, action="addAction", title="Etiket bas", owner="teknik", due="2030-01-15", description="Yeni etiket")
        if asama == "uygulama":
            return i
        a(id=i, action="actionUpdate", itemId=oneri(i)["actions"][0]["id"], status="Tamamlandı"); sahip(i)
        if asama == "kazanc":
            return i
        a(id=i, action="gain", type="Parasal", amount=10000, cost=0, period="Yıllık", explanation="ilk açıklama"); sahip(i)
        while oneri(i)["status"] == "Kazanç onayı" and (asama == "puan" or oneri(i)["gain"].get("evaluatorPending")):
            a(id=i, action="gainApprove"); sahip(i)
        return i

    tip = next((x["name"] for x in (durum()["settings"].get("lists") or {}).get("proposalTypes") or []), "Süreç geliştirme")

    # --- Önerenin pencereleri
    def duzelt():
        i = yeni("Düzelt penceresi denemesi")
        kisi("calisan")
        ac(i, A); pencere("Düzelt", A); ac(i); pencere("Düzelt")
        alan("Mevcut durum", A).fill("A: günde 40 yanlış okuma var"); kaydet(A); yenile()
        alan("Çözüm önerisi").fill("B: altı ayda bir yenilensin"); kaydet()
        p = oneri(i)
        denetle((p["problem"], p["solution"]) == ("A: günde 40 yanlış okuma var", "B: altı ayda bir yenilensin"), "Düzelt: farklı alanlar birleşir", (p["problem"], p["solution"]))
        ac(i); pencere("Düzelt"); a(action="editOwn", id=i, title=p["title"], problem="A ikinci hâli", solution=p["solution"]); yenile()
        alan("Mevcut durum").fill("B ikinci hâli"); kaydet()
        denetle(oneri(i)["problem"] == "A ikinci hâli" and acik() and "A ikinci hâli" in ileti() and alan("Mevcut durum").input_value() == "B ikinci hâli", "Düzelt: aynı alan çakışınca durur, değeri söyler, yazılan kalır", (oneri(i)["problem"], ileti()))
        if acik():
            kaydet()
            denetle(oneri(i)["problem"] == "B ikinci hâli" and not acik(), "Düzelt: ikinci kaydediş bilerek yazar", ileti())
        # Ekran yenilenmeden kaydederse sunucunun 409'u aynı yoldan geçer.
        ac(i); pencere("Düzelt"); a(action="editOwn", id=i, title=p["title"], problem="A üçüncü hâli", solution=p["solution"])
        alan("Çözüm önerisi").fill("B üçüncü çözüm"); kaydet()
        p = oneri(i)
        denetle((p["problem"], p["solution"]) == ("A üçüncü hâli", "B üçüncü çözüm") and not acik(), "Düzelt: yenilenmemiş sekmede de birleşir", (p["problem"], p["solution"], ileti()))
    dene("Düzelt", duzelt)

    def revizyon():
        i = yeni("Revizyon penceresi denemesi"); a(action="revision", id=i, reason="ayrıntı ver"); kisi("calisan")
        ac(i); pencere("Düzenle ve tekrar gönder")
        a(action="resubmit", id=i, problem="A revizyon metni", solution="Yılda bir yenilensin")
        sahip(i); a(action="revision", id=i, reason="bir daha bak"); kisi("calisan"); yenile()
        alan("Çözüm önerisi").fill("B revizyon çözümü"); kaydet(); p = oneri(i)
        denetle((p["problem"], p["solution"]) == ("A revizyon metni", "B revizyon çözümü"), "Düzenle ve tekrar gönder", (p["problem"], p["solution"], ileti()))
    dene("Düzenle ve tekrar gönder", revizyon)

    # --- Sorumluların dolu gelen pencereleri
    def bolum_alan():
        i = yeni("Bölüm düzeltme denemesi"); ac(i); pencere("Bölümü / alanı düzelt")
        a(action="correct", id=i, operation="Mal Kabul", category="Maliyet"); yenile()
        alan("Bölüm").select_option("Depolama"); kaydet(); p = oneri(i)
        denetle((p["operation"], p["category"]) == ("Depolama", "Maliyet"), "Bölüm ve alan düzeltme", (p["operation"], p["category"], ileti()))
    dene("Bölüm ve alan düzeltme", bolum_alan)

    def is_duzenle():
        i = yeni("Aksiyon düzenleme denemesi", "uygulama"); x = oneri(i)["actions"][0]
        ac(i); B.locator(".drawer").get_by_role("button", name=re.compile("^Aksiyonlar")).first.click()
        B.get_by_role("button", name="Aksiyonu düzenle veya devret").first.click(); B.locator(".modal").wait_for()
        a(action="editWork", id=i, itemId=x["id"], kind="action", title=x["title"], owner="calisan", due="2030-02-20", reason="tarih kaydı"); yenile()
        B.locator(".modal input").first.fill("B yeni iş adı"); B.locator(".modal textarea").last.fill("ad düzeltildi"); kaydet(); y = oneri(i)["actions"][0]
        denetle((y["title"], y["owner"], y["due"]) == ("B yeni iş adı", "calisan", "2030-02-20"), "Aksiyonu düzenle / devret", (y["title"], y["owner"], y["due"], ileti()))
    dene("Aksiyonu düzenle / devret", is_duzenle)

    def kazanc():
        i = yeni("Kazanç girme denemesi", "onay"); a(action="gainReturn", id=i, reason="yeniden bak"); sahip(i)
        ac(i); pencere("Kazanç gir")
        a(action="gain", id=i, type="Parasal", amount=99000, cost=0, period="Yıllık", explanation="ilk açıklama"); sahip(i)
        a(action="gainReturn", id=i, reason="bir daha"); sahip(i); yenile()
        alan("Açıklama").or_(B.locator(".modal textarea").first).first.fill("B açıklaması uzun"); kaydet(); g = oneri(i)["gain"]
        denetle((g["amount"], g["explanation"]) == (99000, "B açıklaması uzun"), "Kazanç gir", (g["amount"], g["explanation"], ileti()))
    dene("Kazanç gir", kazanc)

    def kazanc_degistir():
        i = yeni("Kazanç değiştirme denemesi", "onay")
        ac(i); pencere("Kazancı değiştir")
        a(action="gainEdit", id=i, type="Parasal", amount=55000, cost=0, period="Aylık", explanation="ilk açıklama", reason="tutar yanlıştı"); yenile()
        B.locator(".modal textarea").first.fill("B yeni açıklama"); B.locator(".modal textarea").last.fill("açıklama eksikti"); kaydet(); g = oneri(i)["gain"]
        denetle((g["amount"], g["period"], g["explanation"]) == (55000, "Aylık", "B yeni açıklama"), "Kazancı değiştir", (g["amount"], g["period"], g["explanation"], ileti()))
        # Aynı alan: ileti tutarı para biçiminde yazar, cümleler noktayla ayrılır.
        i = yeni("Kazanç çakışma denemesi", "onay")
        ac(i); pencere("Kazancı değiştir")
        a(action="gainEdit", id=i, type="Parasal", amount=1250000, cost=0, period="Yıllık", explanation="ilk açıklama", reason="tutar yanlıştı"); yenile()
        B.locator(".modal input[inputmode]").first.fill("30000"); B.locator(".modal textarea").last.fill("tutar yanlıştı"); kaydet()
        denetle(oneri(i)["gain"]["amount"] == 1250000 and "Tutar: ₺1.250.000. Yazdıkların duruyor" in ileti(), "Kazancı değiştir: çakışma iletisi okunur", (oneri(i)["gain"]["amount"], ileti()))
    dene("Kazancı değiştir", kazanc_degistir)

    def yaygin():
        i = yeni("Yaygınlaştırma denemesi", "uygulama"); a(action="spread", id=i, operations=["Depolama"], note="ilk not")
        ac(i)
        for sek in ("Kazanç", "Özet"):
            if not B.get_by_role("button", name="Yaygınlaştırmayı düzelt").count():
                B.locator(".drawer").get_by_role("button", name=re.compile("^" + sek)).first.click(); B.wait_for_timeout(200)
        pencere("Yaygınlaştırmayı düzelt")
        a(action="spread", id=i, operations=["Depolama", "Sevkiyat"], note="ilk not"); yenile()
        B.locator(".modal textarea, .modal input[type=text]").last.fill("B notu"); kaydet(); x = oneri(i)["spread"]
        denetle((sorted(x["operations"]), x["note"]) == (["Depolama", "Sevkiyat"], "B notu"), "Yaygınlaştırma", (x, ileti()))
    dene("Yaygınlaştırma", yaygin)

    def matris():
        kisi("admin"); r = next(x for x in durum()["matrix"] if x["operation"] == "Nakliye")
        ekran("matrix"); B.locator("tr", has_text="Nakliye").get_by_role("button", name=re.compile("^Düzenle")).first.click(); B.locator(".modal").wait_for()
        a(**{**r, "action": "matrix", "pre": "admin", "transfer": False}); yenile()
        B.evaluate("() => 0"); y0 = next(x for x in durum()["matrix"] if x["operation"] == "Nakliye")
        sec = B.locator(".modal select")
        if sec.count():
            sec.last.select_option(index=1)
        kaydet(); y = next(x for x in durum()["matrix"] if x["operation"] == "Nakliye")
        denetle(y0["pre"] == "admin" and y["pre"] == "admin" and not acik(), "Atama matrisi", (r["pre"], y["pre"], ileti()))
    dene("Atama matrisi", matris)

    def yonetim():
        kisi("admin"); ekran("dashboard"); B.get_by_role("button", name="Raporları yönet").click(); B.locator(".modal").wait_for()
        kutu = B.locator(".modal input[type=checkbox]"); kutu.nth(0).uncheck()
        once = durum()["settings"].get("disabledReports") or []
        a(action="reportSettings", disabledReports=[*once, RAPOR]); yenile(); kaydet()
        son = durum()["settings"].get("disabledReports") or []
        denetle(RAPOR in son and len(son) == len(once) + 2, "Pano rapor ayarları: iki sekmenin seçimi birleşir", (once, son, ileti()))
        ekran("users"); ad = B.evaluate("() => fetch('/api/state').then(r => r.json()).then(r => r.users.find(u => u.id === 'teknik').name)"); B.locator("tr", has_text=ad).get_by_role("button", name="İzin", exact=True).first.click(); B.locator(".modal").wait_for()
        a(action="leave", userId="teknik", **{"from": "2030-03-01", "to": "2030-03-10"}); yenile()
        for n, g in enumerate(("2030-05-01", "2030-05-09")):
            B.locator(".modal input[type=date]").nth(n).fill(g)
        kaydet(); x = durum()["settings"]["leaves"]["teknik"]
        denetle(x["from"] == "2030-03-01" and acik() and "03.2030" in ileti(), "İzin tarihleri: çakışınca durur ve söyler", (x, ileti()))
    RAPOR = "directorates"
    dene("Yönetim pencereleri", yonetim)

    # --- Karar pencereleri: öneri değiştiyse önce söylenir; yalnız yorum geldiyse karar durmaz.
    def karar():
        i = yeni("Karar penceresi denemesi", "bolum"); ac(i); pencere("Reddet")
        a(action="comment", id=i, text="Araya yorum girdi"); yenile()
        B.locator(".modal select").first.select_option(index=2); B.locator(".modal textarea").first.fill("Şu an uygun değil"); kaydet()
        denetle(oneri(i)["status"] == "Reddedildi", "Reddet: araya giren yorum kararı durdurmaz", (oneri(i)["status"], ileti()))
        i = yeni("Puan penceresi denemesi", "puan"); ac(i); pencere("Puanla ve tamamla")
        puanci = oneri(i)["owner"]; kisi("admin")
        a(action="rollback", id=i, target="Kazanç girişi", reason="tutar yanlış"); sahip(i)
        a(id=i, action="gain", type="Parasal", amount=1, cost=0, period="Yıllık", explanation="tutar düzeltildi"); sahip(i)
        while oneri(i)["status"] == "Kazanç onayı":
            a(id=i, action="gainApprove"); sahip(i)
        kisi(adlar[puanci])
        yenile()
        for g in B.locator(".modal .score-levels-pick").all():
            g.locator("button").last.click()
        kaydet()
        denetle(oneri(i)["status"] == "Puanlama" and acik() and "değişti" in ileti(), "Puanla: kazanç arada değiştiyse durur ve söyler", (oneri(i)["status"], ileti()))
        if acik():
            kaydet(); denetle(oneri(i)["status"] == "Tamamlandı", "Puanla: bakıp yeniden kaydedince yazar", (oneri(i)["status"], ileti()))
    dene("Karar pencereleri", karar)

    # --- Kendi kendine kaydedilen liste ve Uygula'lı tanım
    def liste():
        kisi("admin"); ekran("definitions"); B.locator("#g-yerler > summary").click(); B.locator("#tanim-lokasyonlar > summary").click()
        once = durum()["settings"]["locations"]
        a(action="defineLocations", locations=[*once, "A rafı"])  # B yenilenmedi: ilk istek 409 alır, kendisi yeniden dener
        B.get_by_label("Yeni lokasyon").fill("B rafı"); B.locator("#tanim-lokasyonlar").get_by_role("button", name="Ekle").click(); B.wait_for_timeout(4500)
        son = durum()["settings"]["locations"]
        denetle({"A rafı", "B rafı", *once} == set(son), "Tanımlar, otomatik kaydedilen liste", set(son) ^ {"A rafı", "B rafı", *once})
        # Geri al yalnız kendi eklediğini kaldırır; o arada başkasının eklediği kalır
        a(action="defineLocations", locations=[*son, "A ikinci rafı"]); yenile()
        B.locator("#tanim-lokasyonlar").get_by_role("button", name="Geri al").click(); B.wait_for_timeout(3000)
        son = durum()["settings"]["locations"]
        denetle({"A rafı", "A ikinci rafı", *once} == set(son), "Tanımlar, Geri al başkasının eklediğini silmez", set(son) ^ {"A rafı", "A ikinci rafı", *once})
        B.locator("#g-oneri > summary").click(); B.locator("#tanim-esanlam > summary").click()
        es = durum()["settings"].get("synonyms") or []; kutu = B.locator("#tanim-esanlam textarea")
        a(action="defineSynonyms", synonyms=[*es, ["koli", "kutu"]])
        kutu.fill("\n".join([", ".join(x) for x in es] + ["rampa, yanaşma"])); kutu.blur(); B.wait_for_timeout(4500)
        son = durum()["settings"]["synonyms"]
        denetle(len(son) == len(es) + 2 and ["koli", "kutu"] in son and ["rampa", "yanaşma"] in son, "Tanımlar, eş anlam satırları birleşir", son)
        B.locator("#g-org > summary").click(); B.locator("#tanim-org > summary").click()
        org = durum()["settings"]["org"]; kutu = B.locator("#tanim-org input[type=text], #tanim-org input:not([type])"); kutu2 = kutu.all
        ekle = B.locator("#tanim-org").get_by_role("button", name=re.compile("ekle", re.I)).first; ekle.click(); B.wait_for_timeout(200)
        bos = next(k for k in kutu.all() if not k.input_value()); bos.fill("B departmanı"); B.wait_for_timeout(200)
        a(action="defineOrg", org={**org, "departments": [*org["departments"], {"name": "A departmanı", "directorate": org["departments"][0]["directorate"]}]}); yenile()
        adlar = [k.input_value() for k in kutu.all()]
        denetle("B departmanı" in adlar and "A departmanı" in adlar, "Tanımlar, uygulanmamış taslak silinmez", [x for x in adlar if "departmanı" in x])
        # Adı henüz yazılmamış satır varken öteki sekme kaydeder: eklediği silinmez, yazılan satır yerinde kalır
        ekle.click(); B.wait_for_timeout(200)
        bos = next(i for i, k in enumerate(kutu2()) if not k.input_value()); org = durum()["settings"]["org"]
        a(action="defineOrg", org={**org, "departments": [*org["departments"], {"name": "A ikinci departmanı", "directorate": org["departments"][0]["directorate"]}]}); yenile()
        denetle(kutu2()[bos].input_value() == "", "Tanımlar, yazılmakta olan boş satır yerinde kalır", [k.input_value() for k in kutu2()])
        adlar = [k.input_value() for k in kutu2()]
        denetle("A ikinci departmanı" in adlar and "B departmanı" in adlar, "Tanımlar, boş satır varken ötekinin departmanı silinmez", [x for x in adlar if "departmanı" in x])
    dene("Tanımlar", liste)

    # --- Yeni öneri taslağı
    def taslak():
        kisi("calisan")
        for s in (A, B):
            ekran("new", s)
        KUTU = ".proposal-form input[required]:not([type=radio]):not([type=checkbox])"
        for s, m in ((A, "A sekmesinin önerisi"), (B, "B sekmesinin önerisi")):
            # Playwright'ın fill'i arka plana düşmüş sekmede bazen hiç girdi olayı üretmiyor (31 Aralık 2026, izle görüldü):
            # aynı olay sayfanın içinden verilir.
            s.locator(KUTU).first.evaluate("(e, m) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, m); e.dispatchEvent(new Event('input', {bubbles: true})); }", m)
            s.wait_for_timeout(400)
        bas = lambda s: s.locator(".proposal-form input[required]:not([type=radio]):not([type=checkbox]), .proposal-form textarea").first.input_value()
        for s in (A, B):
            ekran("new", s); s.wait_for_timeout(2000)
        denetle((bas(A), bas(B)) == ("A sekmesinin önerisi", "B sekmesinin önerisi"), "Yeni öneri: iki sekmenin taslağı ayrı kalır", (bas(A), bas(B)))
        B.close(); C = sekme(); ekran("new", C); C.wait_for_timeout(2000)
        denetle(bas(C) == "B sekmesinin önerisi" and bas(A) == "A sekmesinin önerisi", "Yeni öneri: kapanan sekmenin taslağı geri gelir", (bas(A), bas(C)))
        D = sekme(); ekran("new", D); D.wait_for_timeout(2000)
        denetle(bas(D) == "", "Yeni öneri: açık sekmenin taslağı öteki sekmeye girmez", bas(D))
    dene("Yeni öneri taslağı", taslak)
    t.close()
print("SONUÇ", f"KALDI {len(hata)}" if hata else "iki sekme testi geçti")
sys.exit(1 if hata else 0)
