#!/usr/bin/env python3
"""Ekranda yapılan kaydın sessizce kaybolduğu ya da yanlış kişinin adına gittiği iki durum (1 Ocak 2027).

1) Başka bir kayıt sürerken basılan "Uygula" hiç gönderilmiyordu: ekran "kaydedildi" de demiyor, hata da vermiyordu. Yeni
   kampanya da durmadan yeniden kaydediliyor, "Uygula"ya sıra bırakmıyordu. Yavaş bağlantı taklit edilir: süren kaydın isteği tutulur, o sırada "Uygula"ya basılır, istek bırakılınca ikisi de kayıtlı olmalı.
   Kaydı başarısız olan madde (409, 500, ağ) başkasının kaydı gelince ekrandan silinmez.
   Beklerken öteki sekme aynı yeri değiştirdiyse bekleyen onun üzerine yazmaz; yazılan ekranda kalır ve ne olduğu söylenir.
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


def iki_yonetici(t, adres):
    """Ayrı tarayıcıda: ikinci yönetici (mudur) ve çalışan girişe hazırlanır; yöneticinin sayfası döner."""
    c = t.browser.new_context()
    b = c.new_page()
    b.goto(adres + "/")
    for kisi in ("calisan", "mudur", "admin"):
        gir(b, kisi)
    d = api(b, "/api/state")["b"]
    u = next(x for x in d["users"] if x["username"] == "mudur")
    if u["role"] != "admin":
        r = api(b, "/api/command", {"version": d["version"], "action": "user", **u, "userId": u["id"], "active": True, "role": "admin"})
        assert r["s"] == 200, r
    return b


def cikis(s):
    """Kaydedilmemiş bir şey varsa sorulur; burada yine de çıkılır. Sorulduysa True."""
    s.evaluate("() => document.querySelector('[aria-label=\"Çıkış yap\"]').click()")
    s.locator(".login-wrap input[autocomplete=username], .modal .danger").first.wait_for()
    soruldu = s.locator(".modal .danger").count() > 0
    if soruldu:
        s.locator(".modal .danger").click()
    s.locator(".login-wrap input[autocomplete=username]").wait_for()
    return soruldu


def giris(s, kisi):
    f = s.locator(".login-wrap form")
    f.locator("input[autocomplete=username]").fill(kisi)
    f.locator("input[type=password]").first.fill(YENI)
    f.locator("button[type=submit], button.primary").first.click()
    s.wait_for_selector(".sidebar nav button", state="attached")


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


def tanimlar(adres, t):
    """Tanımlar açık sekme, aynı yöneticinin öteki sekmesi ve ilk isteği tutan kayıt listesi."""
    b = t.new_page()
    b.goto(adres + "/")
    gir(b, "admin")
    komut(b, lambda a: {"action": "defineLocations", "locations": a["locations"]})  # boş veritabanında ilk kayıt bütün ayarı yazar
    s = t.new_page()
    s.goto(adres + "/")
    tutulan, giden = [], []
    s.on("response", lambda r: giden.append((r.request.post_data_json["action"], r.status)) if r.url.endswith("/api/command") else None)
    s.route("**/api/command", lambda r: r.continue_() if tutulan else tutulan.append(r))
    tanim_ac(s)
    return s, b, tutulan, giden


def tanim_ac(s):
    ekran(s, "definitions")
    s.locator("#tanim-org").wait_for(state="attached")
    s.evaluate("() => { for (const id of ['tanim-kampanya', 'tanim-org', 'tanim-lokasyonlar']) for (let e = document.getElementById(id); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }")


def lokasyon_ekle(s, ad):
    k = s.locator("#tanim-lokasyonlar")
    k.locator("input").last.fill(ad)
    k.locator("form button").last.click()
    s.evaluate("() => document.activeElement.blur()")


def departman_yaz(s, ad):
    o = s.locator("#tanim-org")
    o.locator("button.text-button:has(svg.lucide-plus)").first.click()
    satir = o.locator("table").first.locator("tbody tr").last
    satir.locator("input").first.fill(ad)
    satir.locator("select").select_option(index=1)
    return o


def komut(b, islem):
    """Öteki sekmenin kaydı: şu anki ayardan yenisini üretir."""
    d = api(b, "/api/state")["b"]
    r = api(b, "/api/command", {"version": d["version"], **islem(d["state"]["settings"])})
    assert r["s"] == 200, r


def departman_ekle(b, ad):
    komut(b, lambda a: {"action": "defineOrg", "org": {**a["org"], "departments": [*a["org"]["departments"], {**a["org"]["departments"][0], "name": ad}]}})


UYGULA = {"name": "Uygula", "exact": True}


def bekleyen_ustune_yazmaz(adres, t):
    """Sırada bekleyen "Uygula", o arada öteki sekmede eklenen departmanı siliyordu (denetim, 1 Ocak 2027)."""
    s, b, tutulan, giden = tanimlar(adres, t)
    ayar = lambda: api(b, "/api/state")["b"]["state"]["settings"]
    depts = lambda: {x["name"] for x in ayar()["org"]["departments"]} & {"Onun departmanı", "Benim departmanım"}
    lokasyon_ekle(s, "Rampa 7")
    denetle(bekle(s, lambda: tutulan), "lokasyon kaydı yolda", giden)
    o = departman_yaz(s, "Benim departmanım")
    o.get_by_role("button", **UYGULA).click()
    departman_ekle(b, "Onun departmanı")
    tutulan[0].continue_()
    uyari = o.get_by_role("alert").filter(has_text="Kaydedilmedi")
    denetle(bekle(s, lambda: uyari.count()), "kaydedilmediği ve nedeni söylenir", (giden, o.inner_text()[-300:]))
    denetle(depts() == {"Onun departmanı"}, "öteki sekmenin eklediği departman silinmez", (depts(), giden))
    adlar = lambda: o.locator("table").first.locator("tbody tr").evaluate_all("l => l.map(x => x.querySelector('input').value)")
    denetle({"Onun departmanı", "Benim departmanım"} <= set(adlar()), "yazılan ekranda kalır, ötekinin eklediği de görünür", adlar())
    denetle(bekle(s, lambda: "Rampa 7" in ayar()["locations"]), "reddedilen lokasyon kendiliğinden yeniden kaydedilir", giden)
    o.get_by_role("button", **UYGULA).click()
    denetle(bekle(s, lambda: len(depts()) == 2), "yeniden uygulanınca ikisi de kayıtlı", (depts(), giden))
    denetle(bekle(s, lambda: uyari.count() == 0), "uyarı kalkar")
    s.close()
    b.close()


def ekrandan_cikinca(adres, t):
    """Beklerken başka ekrana geçen kişinin kaydı da ötekinin eklediğini silmez; taslağı dönünce durur."""
    s, b, tutulan, giden = tanimlar(adres, t)
    depts = lambda: {x["name"] for x in api(b, "/api/state")["b"]["state"]["settings"]["org"]["departments"]} & {"Onun ikinci", "Benim ikinci"}
    lokasyon_ekle(s, "Rampa 8")
    bekle(s, lambda: tutulan)
    o = departman_yaz(s, "Benim ikinci")
    o.get_by_role("button", **UYGULA).click()
    s.evaluate("() => document.querySelector('[data-ekran=overview]').click()")
    o.wait_for(state="detached")
    departman_ekle(b, "Onun ikinci")
    tutulan[0].continue_()
    s.wait_for_timeout(4000)
    denetle(depts() == {"Onun ikinci"}, "ekrandan çıkılınca da öteki sekmenin eklediği silinmez", (depts(), giden))
    s.evaluate("() => document.querySelector('[data-ekran=definitions]').click()")
    o.wait_for(state="attached")
    adlar = o.locator("table").first.locator("tbody tr").evaluate_all("l => l.map(x => x.querySelector('input').value)")
    denetle({"Onun ikinci", "Benim ikinci"} <= set(adlar), "taslak dönünce durur", adlar)
    s.close()
    b.close()


def yalanci_cakisma(adres, t):
    """Araya ilgisiz bir kayıt (yeni öneri) girince kendi süren kaydımız bekleyeni reddettirmez."""
    s, b, tutulan, giden = tanimlar(adres, t)
    ayar = lambda: api(b, "/api/state")["b"]["state"]["settings"]
    lokasyon_ekle(s, "Rampa 9")
    bekle(s, lambda: tutulan)
    o = departman_yaz(s, "Üçüncü departman")
    o.get_by_role("button", **UYGULA).click()
    komut(b, lambda a: {"action": "create", "title": "İlgisiz öneri", "problem": "Sorun metni", "solution": "Çözüm metni", "operation": "Sevkiyat", "category": "Kalite"})
    # Yavaş bilgisayar: yanıt işlendi, ekran 300 ms sonra çizilir. Bekleyen kayıt bu aralıkta eski sürümle gidip 409 alıyordu.
    s.evaluate("""() => { const p = MessagePort.prototype, o = p.postMessage; p.postMessage = function (...a) { setTimeout(() => o.apply(this, a), 300); }; }""")
    tutulan[0].continue_()
    bekle(s, lambda: len(giden) >= 2)
    denetle(bekle(s, lambda: any(x["name"] == "Üçüncü departman" for x in ayar()["org"]["departments"])), "ilgisiz kayıt araya girince bekleyen yine kaydedilir", giden)
    denetle("Rampa 9" in ayar()["locations"] and giden == [("defineLocations", 200), ("defineOrg", 200)], "yalancı 409 olmaz", giden)
    s.close()
    b.close()


def bekleyen_liste(adres, t):
    """Kendiliğinden kaydedilen liste beklerken öteki sekmede eklenen madde silinmez, ikisi birleşir."""
    s, b, tutulan, giden = tanimlar(adres, t)
    ayar = lambda: api(b, "/api/state")["b"]["state"]["settings"]
    o = departman_yaz(s, "Dördüncü departman")
    o.get_by_role("button", **UYGULA).click()
    bekle(s, lambda: tutulan)
    lokasyon_ekle(s, "Benim rampam")
    s.wait_for_timeout(1000)  # liste sıraya girer
    komut(b, lambda a: {"action": "defineLocations", "locations": [*a["locations"], "Onun rampası"]})
    tutulan[0].continue_()
    denetle(bekle(s, lambda: {"Benim rampam", "Onun rampası"} <= set(ayar()["locations"])), "bekleyen liste ötekinin eklediğini silmez", (ayar()["locations"], giden))
    s.close()
    b.close()


def basarisiz_kayit(adres, t, tur):
    """Kaydı iki kez başarısız olan madde, başkasının kaydı gelince ekrandan silinmez; "Yeniden dene" gerçekten gönderir."""
    b = t.new_page()
    b.goto(adres + "/")
    gir(b, "admin")
    s = t.new_page()
    s.goto(adres + "/")
    lok = lambda: api(b, "/api/state")["b"]["state"]["settings"]["locations"]
    benim, onun = f"Benim {tur}", f"Onun {tur}"
    giden, bozuk = [], [True]

    def yol(r):
        giden.append(r.request.post_data_json)
        if not bozuk[0]:
            r.continue_()
        elif tur == "ag":
            r.abort()
        else:
            r.fulfill(status=int(tur), json={"error": "deneme " + tur})

    s.route("**/api/command", yol)
    tanim_ac(s)
    k = s.locator("#tanim-lokasyonlar")
    lokasyon_ekle(s, benim)
    yeniden = k.get_by_role("button", name="Yeniden dene")
    denetle(bekle(s, lambda: yeniden.count()) and len(giden) == 2, f"{tur}: iki deneme de başarısız, ekran söyler", len(giden))
    # Başkasının kaydı gelir; birleşen liste kendiliğinden yeniden denenir, o da başarısız olur.
    komut(b, lambda a: {"action": "defineLocations", "locations": [*a["locations"], onun]})
    s.evaluate("() => window.dispatchEvent(new Event('focus'))")
    denetle(bekle(s, lambda: onun in k.inner_text(), 40), f"{tur}: ötekinin eklediği görünür", k.inner_text()[:300])
    denetle(benim in k.inner_text(), f"{tur}: yazılan madde ekranda kalır", k.inner_text()[:300])
    denetle(bekle(s, lambda: yeniden.count() and len(giden) >= 4), f"{tur}: hata yine söylenir", len(giden))
    bozuk[0] = False
    once = len(giden)
    if yeniden.count():
        yeniden.click()
    denetle(bekle(s, lambda: {benim, onun} <= set(lok())) and len(giden) == once + 1, f'{tur}: "Yeniden dene" gönderir, ikisi de kayıtlı', (lok(), len(giden) - once))
    s.close()
    b.close()


def uc_sekme(adres, t):
    """Üç sekme aynı anda birer lokasyon ekler. Üçüncüsü iki kez 409 alır, ardından bir kayıt daha gelir: hiçbiri kaybolmaz."""
    ilk = t.new_page()
    ilk.goto(adres + "/")
    gir(ilk, "admin")
    sekmeler, tutulan, birak = [], [[], [], []], []
    tut = lambda liste: lambda r: r.continue_() if birak else liste.append(r)
    for i in range(3):
        s = t.new_page()
        s.goto(adres + "/")
        tanim_ac(s)
        s.route("**/api/command", tut(tutulan[i]))
        sekmeler.append(s)
    adlar = [f"Sekme {i + 1} rampası" for i in range(3)]
    for s, ad in zip(sekmeler, adlar):
        lokasyon_ekle(s, ad)
    lok = lambda: api(ilk, "/api/state")["b"]["state"]["settings"]["locations"]
    panel = lambda s: s.locator("#tanim-lokasyonlar")
    gonder = lambda i, n: (bekle(ilk, lambda: len(tutulan[i]) > n), tutulan[i][n].continue_())
    gonder(0, 0)
    bekle(ilk, lambda: adlar[0] in lok())
    gonder(1, 0)  # 409
    gonder(2, 0)  # 409
    gonder(1, 1)
    bekle(ilk, lambda: adlar[1] in lok())
    gonder(2, 1)  # ikinci 409
    yeniden = panel(sekmeler[2]).get_by_role("button", name="Yeniden dene")
    denetle(bekle(ilk, lambda: yeniden.count()), "üçüncü sekme kaydedilemediğini söyler")
    birak.append(True)
    komut(ilk, lambda a: {"action": "defineLocations", "locations": [*a["locations"], "Dördüncü rampa"]})
    sekmeler[2].evaluate("() => window.dispatchEvent(new Event('focus'))")
    bekle(ilk, lambda: "Dördüncü rampa" in panel(sekmeler[2]).inner_text())
    denetle(bekle(ilk, lambda: {*adlar, "Dördüncü rampa"} <= set(lok())), "üç sekmenin eklediği de kayıtlı", lok())
    denetle(all(a in panel(sekmeler[2]).inner_text() for a in adlar), "üçü de üçüncü sekmede görünür")
    for s in [ilk, *sekmeler]:
        s.close()


ARADA_BAS = """([bolum, gorev]) => new Promise((tamam, olmadi) => {
  setTimeout(() => olmadi(Error('yenileme gelmedi')), 8000);
  const p = Response.prototype, asil = p.json;
  p.json = async function () {
    const x = await asil.call(this);
    if (x?.state) {
      p.json = asil;
      const k = new MessageChannel();
      let n = gorev;
      k.port1.onmessage = () => {
        if (n--) return k.port2.postMessage(0);
        [...document.querySelectorAll(bolum + ' button')].find((x) => x.querySelector('svg.lucide-plus')).click();
        tamam();
      };
      k.port2.postMessage(0);
    }
    return x;
  };
  window.dispatchEvent(new Event('focus'));
})"""


def yenilenirken_basilan(adres, t):
    """Öteki sekmenin eklediği gelip ekrana çizilirken basılan "ekle" onu silmez, kendi satırı da durur (2 Ocak 2027).
    Çizim birkaç tarayıcı görevine bölünür; basış her birinin arasında denenir, gecikmeye bırakılmaz."""
    b, s = t.new_page(), t.new_page()
    for x in (b, s):
        x.goto(adres + "/")
        gir(x, "admin")
    ayar = lambda: api(b, "/api/state")["b"]["state"]["settings"]
    tanim_ac(s)
    s.evaluate("() => { for (let e = document.getElementById('tanim-ret'); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }")
    birak = lambda: s.evaluate("() => document.activeElement?.blur()")
    liste, org = s.locator("#tanim-ret"), s.locator("#tanim-org")
    satirlar = liste.locator(".def-items li input[maxlength]")
    nedenler = lambda: [x["name"] for x in (ayar().get("lists") or {}).get("rejectReasons", [])]

    def bos_satiri_yaz(ad):
        k = satirlar.evaluate_all("l => l.map(x => x.value)")
        if "" in k:
            satirlar.nth(k.index("")).fill(ad)
            birak()

    liste.get_by_role("button", name="Madde ekle").click()
    bos_satiri_yaz("İlk neden")
    bekle(s, lambda: "İlk neden" in nedenler())
    s.wait_for_timeout(900)
    eksik = []
    for i in range(7):
        komut(b, lambda a: {"action": "defineList", "key": "rejectReasons", "items": [*a["lists"]["rejectReasons"], {"id": "", "name": f"Onun nedeni {i}", "active": True}]})
        s.evaluate(ARADA_BAS, ["#tanim-ret", i])
        s.wait_for_timeout(200)
        bos_satiri_yaz(f"Benim nedenim {i}")
        beklenen = {f"Onun nedeni {i}", f"Benim nedenim {i}"}
        bekle(s, lambda: f"Benim nedenim {i}" in nedenler(), 4)
        eksik += sorted(beklenen - set(nedenler()))
        s.wait_for_timeout(700)
    denetle(not eksik, "liste yenilenirken basılan ekle: ikisinin eklediği de kayıtlı", eksik)
    eksik = []
    for i in range(7):
        departman_ekle(b, f"Onun birimi {i}")
        s.evaluate(ARADA_BAS, ["#tanim-org", i])
        s.wait_for_timeout(200)
        satir = org.locator("table").first.locator("tbody tr")
        k = satir.evaluate_all("l => l.map(x => x.querySelector('input').value)")
        if "" in k:
            satir = satir.nth(k.index(""))
            satir.locator("select").select_option(index=1)
            satir.locator("input").first.fill(f"Benim birimim {i}")
        if org.get_by_role("button", **UYGULA).is_enabled():
            org.get_by_role("button", **UYGULA).click()
        adlar = lambda: {x["name"] for x in ayar()["org"]["departments"]}
        bekle(s, lambda: f"Benim birimim {i}" in adlar(), 4)
        eksik += sorted({f"Onun birimi {i}", f"Benim birimim {i}"} - adlar())
        s.wait_for_timeout(500)
    denetle(not eksik, "taslak yenilenirken basılan ekle: ikisinin eklediği de kayıtlı", eksik)
    s.close()
    b.close()


def ekrandan_cikan_kayit(adres, t):
    """Kaydı başarısız olan ya da yarım kalan madde, Tanımlar'dan çıkıp dönünce durur; kişi karar vermeden gönderilmez."""
    b = t.new_page()
    b.goto(adres + "/")
    gir(b, "admin")
    s = t.new_page()
    s.goto(adres + "/")
    lok = lambda: api(b, "/api/state")["b"]["state"]["settings"]["locations"]
    giden, tutulan, kip = [], [], ["500"]

    def yol(r):
        giden.append(r.request.post_data_json)
        if kip[0] == "500":
            r.fulfill(status=500, json={"error": "deneme 500"})
        elif kip[0] == "tut":
            tutulan.append(r)
        else:
            r.continue_()

    s.route("**/api/command", yol)
    tanim_ac(s)
    k = s.locator("#tanim-lokasyonlar")
    git = lambda ad: s.evaluate("id => document.querySelector(`[data-ekran=${id}]`).click()", ad)
    yeniden = k.get_by_role("button", name="Yeniden dene")
    kapanma = lambda: s.evaluate("() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }")

    def cik():
        git("overview")
        k.wait_for(state="detached")

    def don():
        git("definitions")
        k.wait_for(state="attached")

    # 1) İki deneme de başarısız, sonra çıkıldı; bu arada başkası da ekledi
    lokasyon_ekle(s, "Çıkan rampa")
    bekle(s, lambda: yeniden.count())
    n = len(giden)
    cik()
    denetle(kapanma(), "başka ekrandayken de sekme kapanışında uyarır")
    komut(b, lambda a: {"action": "defineLocations", "locations": [*a["locations"], "Onun çıkan rampası"]})
    s.evaluate("() => window.dispatchEvent(new Event('focus'))")
    s.wait_for_timeout(2500)
    don()
    denetle("Çıkan rampa" in k.inner_text() and "Onun çıkan rampası" in k.inner_text(), "kaydedilemeyen madde dönünce durur, ötekinin eklediği de görünür", k.inner_text()[:300])
    denetle(yeniden.count() == 1, "kaydedilmediği yazar", k.inner_text()[:300])
    s.wait_for_timeout(1500)
    denetle(len(giden) == n, "sessizce yeniden gönderilmez", len(giden) - n)
    kip[0] = "geç"
    if yeniden.count():
        yeniden.click()
    denetle(bekle(s, lambda: {"Çıkan rampa", "Onun çıkan rampası"} <= set(lok())), '"Yeniden dene" ikisini de kaydeder', lok())
    denetle(bekle(s, lambda: yeniden.count() == 0) and not kapanma(), "kaydedilince uyarı kalmaz")

    # 2) Kayıt sürerken çıkıldı, sonra başarısız oldu
    kip[0] = "tut"
    lokasyon_ekle(s, "Yarım rampa")
    bekle(s, lambda: tutulan)
    cik()
    kip[0] = "500"
    tutulan.pop().fulfill(status=500, json={"error": "deneme 500"})
    s.wait_for_timeout(2500)
    don()
    denetle("Yarım rampa" in k.inner_text() and yeniden.count() == 1, "çıkarken süren kayıt başarısız olunca da dönünce durur", k.inner_text()[:300])
    kip[0] = "geç"
    if yeniden.count():
        yeniden.click()
    bekle(s, lambda: "Yarım rampa" in lok())

    # 3) Kayıt sürerken bir madde daha yazılıp çıkıldı
    kip[0] = "tut"
    lokasyon_ekle(s, "Birinci ek")
    bekle(s, lambda: tutulan)
    lokasyon_ekle(s, "İkinci ek")
    cik()
    kip[0] = "geç"
    tutulan.pop().continue_()
    denetle(bekle(s, lambda: "İkinci ek" in lok()) and "Birinci ek" in lok(), "süren kayıttan sonra yazılan, kaydedileni silmez", lok())
    denetle(bekle(s, lambda: not kapanma()), "arkada kaydedilince uyarı kalmaz")

    # 4) Kayıt sürerken çıkılıp dönüldü
    don()
    kip[0] = "tut"
    lokasyon_ekle(s, "Dönüşte ek")
    bekle(s, lambda: tutulan)
    n = len(giden)
    cik()
    don()
    denetle("Dönüşte ek" in k.inner_text() and not yeniden.count(), "süren kayıt dönünce görünür, hata denmez", k.inner_text()[:300])
    kip[0] = "geç"
    tutulan.pop().continue_()
    denetle(bekle(s, lambda: "Kaydedildi" in k.inner_text()) and lok().count("Dönüşte ek") == 1 and len(giden) == n, "bir kez kaydedilir", (lok(), len(giden) - n))
    s.close()
    b.close()


def yaniti_kaybolan(adres, t):
    """Sunucu yeni satırı yazar, yanıt yolda kaybolur: ekranda tek satır durur, ikinci kez yazılmaz."""
    b = t.new_page()
    b.goto(adres + "/")
    gir(b, "admin")
    s = t.new_page()
    s.goto(adres + "/")
    ayar = lambda: api(b, "/api/state")["b"]["state"]["settings"]
    kip, yazilan = ["kaybol"], []

    def yol(r):
        y = r.fetch()
        if y.status == 200:
            yazilan.append(r.request.post_data_json["action"])
        if y.status == 200 and kip[0] == "kaybol":
            kip[0] = ""
            return r.abort()
        r.fulfill(response=y)

    s.route("**/api/command", yol)
    tanim_ac(s)
    k = s.locator("#tanim-kampanya")
    adlar = lambda kap, sinif: kap.locator(sinif).evaluate_all("l => l.map(x => x.value)")
    once = len(ayar().get("campaigns", []))
    k.get_by_role("button", name=re.compile("Kampanya ekle")).click()
    k.locator(".campaign-row").last.locator("input").first.fill("Kaybolan yanıt")
    s.evaluate("() => document.activeElement.blur()")
    denetle(bekle(s, lambda: "defineCampaigns" in yazilan), "kampanya sunucuya yazıldı, yanıt kayboldu", yazilan)
    s.wait_for_timeout(4000)
    yeniden = k.get_by_role("button", name="Yeniden dene")
    if yeniden.count():
        yeniden.click()
        s.wait_for_timeout(1500)
    denetle(k.locator(".campaign-row").count() == once + 1, "ekranda tek satır", k.inner_text()[:300])
    denetle([x["title"] for x in ayar()["campaigns"]].count("Kaybolan yanıt") == 1, "sunucuda tek kampanya", ayar()["campaigns"])
    denetle(yeniden.count() == 0, "yazılmış kampanyaya kaydedilemedi denmez", k.inner_text()[:300])

    # Adı düzeltilince aynı kampanya değişir
    k.locator(".campaign-row").last.locator("input").first.fill("Kaybolan yanıt 2")
    s.evaluate("() => document.activeElement.blur()")
    denetle(bekle(s, lambda: [x["title"] for x in ayar()["campaigns"]].count("Kaybolan yanıt 2") == 1) and len(ayar()["campaigns"]) == once + 1, "sonradan düzeltilen ad aynı kampanyaya yazılır", ayar()["campaigns"])

    # Kendiliğinden kaydedilen liste: ret nedeni
    kip[0] = "kaybol"
    s.evaluate("() => { for (let e = document.getElementById('tanim-ret'); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }")
    r = s.locator("#tanim-ret")
    n = r.locator(".def-items li").count()
    r.get_by_role("button", name=re.compile("Madde ekle")).click()
    r.locator(".def-items li").last.locator("input").first.fill("Yanıtı kaybolan neden")
    s.evaluate("() => document.activeElement.blur()")
    bekle(s, lambda: "defineList" in yazilan)
    s.wait_for_timeout(4000)
    denetle(r.locator(".def-items li").count() == n + 1, "ret nedeni ekranda tek satır", r.inner_text()[:300])
    denetle([x["name"] for x in ayar()["lists"]["rejectReasons"]].count("Yanıtı kaybolan neden") == 1, "ret nedeni sunucuda bir kez")
    s.close()
    b.close()


def oturum_degisimi(adres, t):
    """Kayıt yoldayken çıkılıp aynı sekmede başkası girerse yeniden deneme onun hesabıyla gitmez (denetim, 1 Ocak 2027)."""
    b = iki_yonetici(t, adres)
    s = t.new_page()
    s.goto(adres + "/")
    lok = lambda: api(b, "/api/state")["b"]["state"]["settings"]["locations"]
    giden, tutulan, tut = [], [], [False]

    def yol(r):
        giden.append((r.request.headers.get("x-ivme-hesap"), r.request.post_data_json.get("locations")))
        tutulan.append(r) if tut[0] else r.continue_()

    s.route("**/api/command", yol)
    gir(s, "admin")
    k = s.locator("#tanim-lokasyonlar")
    kapanma = lambda: s.evaluate("() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }")
    hata = lambda: s.locator(".error").all_inner_texts()

    for kisi, rol in (("mudur", "başka yönetici"), ("calisan", "yönetici olmayan"), ("admin", "kendisi yeniden")):
        s.reload()
        s.wait_for_selector(".sidebar nav button, .login-wrap", state="attached")
        if s.locator(".login-wrap").count():
            giris(s, "admin")
        tanim_ac(s)
        tut[0] = True
        ad = "Çıkanın rampası " + kisi
        lokasyon_ekle(s, ad)
        bekle(s, lambda: tutulan)
        cikis(s)
        denetle(not kapanma(), f"{rol}: çıkıştan sonra giriş ekranında kapanma uyarısı yok")
        n = len(giden)
        giris(s, kisi)
        tut[0] = False
        tutulan.pop().fulfill(status=500, json={"error": "deneme 500"})
        s.wait_for_timeout(3500)
        denetle(len(giden) == n, f"{rol}: çıkanın kaydı yeniden gönderilmez", giden[n:])
        denetle(ad not in lok(), f"{rol}: çıkanın kaydı yazılmaz", lok())
        denetle(not hata() and not s.get_by_role("button", name="Yeniden dene").count(), f"{rol}: çıkanın hatası ekranda yok", hata())
        if kisi != "calisan":
            s.evaluate("() => document.querySelector('[data-ekran=definitions]').click()")
            k.wait_for(state="attached")
            s.evaluate("() => { for (let e = document.getElementById('tanim-lokasyonlar'); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }")
            denetle(ad not in k.inner_text(), f"{rol}: çıkanın yazdığı ekranda yok")
            lokasyon_ekle(s, "Girenin rampası " + kisi)
            denetle(bekle(s, lambda: "Girenin rampası " + kisi in lok()) and len(giden) == n + 1, f"{rol}: kendi kaydı bir kez gider", giden[n:])
        cikis(s)

    # Çıkanın isteği hâlâ yoldayken girenin kaydı beklemez, kilitlenmez
    giris(s, "admin")
    tanim_ac(s)
    tut[0] = True
    lokasyon_ekle(s, "Yolda kalan rampa")
    bekle(s, lambda: tutulan)
    cikis(s)
    giris(s, "mudur")
    tut[0] = False
    tanim_git = "() => document.querySelector('[data-ekran=definitions]').click()"
    s.evaluate(tanim_git)
    k.wait_for(state="attached")
    s.evaluate("() => { for (let e = document.getElementById('tanim-lokasyonlar'); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }")
    lokasyon_ekle(s, "Beklemeyen rampa")
    denetle(bekle(s, lambda: "Beklemeyen rampa" in lok(), 5), "çıkanın süren kaydı girenin kaydını bekletmez", lok())
    tutulan.pop().abort()

    # Yalnız boş satır: sekme kapanırken uyarı yok; ad yazılınca var
    s.evaluate("() => { for (let e = document.getElementById('tanim-ret'); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }")
    ret = s.locator("#tanim-ret")
    bekle(s, lambda: ret.get_by_role("button", name="Madde ekle").is_enabled())
    ret.get_by_role("button", name="Madde ekle").click()
    s.evaluate("() => document.querySelector('[data-ekran=overview]').click()")
    ret.wait_for(state="detached")
    denetle(not kapanma(), "yalnız boş satır varken kapanma uyarısı yok")
    s.close()
    b.context.close()


def cikis_sorusu(adres, t):
    """Kaydedilmemiş madde ya da uygulanmamış taslak varken çıkış sorulur; yoldaki kaydın sonucu kısa süre beklenir."""
    b = iki_yonetici(t, adres)
    lok = lambda: api(b, "/api/state")["b"]["state"]["settings"]["locations"]
    s = t.new_page()
    s.goto(adres + "/")
    gir(s, "admin")
    kip, tutulan = ["gec"], []

    def yol(r):
        if kip[0] == "500":
            r.fulfill(status=500, json={"error": "deneme 500"})
        elif kip[0] == "tut":
            tutulan.append(r)
        else:
            r.continue_()

    s.route("**/api/command", yol)
    cik = lambda: s.evaluate("() => document.querySelector('[aria-label=\"Çıkış yap\"], [aria-label=\"Sign out\"], [aria-label=\"Log out\"]').click()")
    soru, giris_ekrani = s.locator(".modal"), s.locator(".login-wrap input[autocomplete=username]")

    def ac(dil="tr"):
        s.goto(adres + "/?lang=" + dil)
        s.wait_for_selector(".sidebar nav button, .login-wrap", state="attached")
        if giris_ekrani.count():
            giris(s, "admin")
        tanim_ac(s)

    # 1) Yazılan hemen ardından çıkış: kayıt sonucu beklenir, sorulmadan çıkılır ve kaydedilmiştir
    ac()
    lokasyon_ekle(s, "Çıkarken yazılan")
    cik()
    giris_ekrani.wait_for()
    denetle("Çıkarken yazılan" in lok(), "sırası gelmemiş kayıt çıkmadan önce gider, sorulmaz", lok())

    # 2) Kaydı başarısız madde: sorulur; vazgeçilince madde durur; yine de çıkılınca çıkılır (iki dilde)
    for dil, metin, vazgec, yine in (("tr", "Kaydedilmemiş değişiklik var; çıkarsan silinir.", "Vazgeç", "Yine de çık"), ("en", "You have unsaved changes; they will be lost if you sign out.", "Cancel", "Sign out anyway")):
        ac(dil)
        kip[0] = "500"
        ad = "Kaydedilemeyen " + dil
        lokasyon_ekle(s, ad)
        k = s.locator("#tanim-lokasyonlar")
        bekle(s, lambda: k.locator(".kayit-durumu button").count())
        cik()
        denetle(bekle(s, lambda: soru.count()) and metin in soru.inner_text(), f"{dil}: çıkış sorulur", soru.inner_text()[:200] if soru.count() else "soru yok")
        if soru.count():
            soru.get_by_role("button", name=vazgec, exact=True).click()
        denetle(soru.count() == 0 and giris_ekrani.count() == 0 and ad in k.inner_text(), f"{dil}: vazgeçince madde durur", k.inner_text()[:200] if k.count() else "")
        if giris_ekrani.count() == 0:
            # Başka ekrandayken de sorulur
            s.evaluate("() => document.querySelector('[data-ekran=overview]').click()")
            k.wait_for(state="detached")
            cik()
            bekle(s, lambda: soru.count())
            soru.get_by_role("button", name=yine).click()
            giris_ekrani.wait_for()
        denetle(ad not in lok(), f"{dil}: yine de çıkılınca kaydedilmeden çıkılır")
        kip[0] = "gec"

    # 3) Uygulanmamış taslak
    ac()
    departman_yaz(s, "Taslak departman")
    cik()
    denetle(bekle(s, lambda: soru.count()), "uygulanmamış taslak varken sorulur")
    if soru.count():
        soru.get_by_role("button", name="Vazgeç", exact=True).click()
        s.locator("#tanim-org").get_by_role("button", name="Vazgeç", exact=True).click()
        # 4) Yanıt hiç gelmiyorsa sonsuza dek beklenmez
        kip[0] = "tut"
        lokasyon_ekle(s, "Yanıtsız")
        bekle(s, lambda: tutulan)
        cik()
        denetle(bekle(s, lambda: soru.count(), 6), "yanıt gelmeyen kayıtta kısa süre sonra sorulur")
        soru.get_by_role("button", name="Yine de çık").click()
        denetle(bekle(s, lambda: giris_ekrani.count()), "kayıt yoldayken de çıkılabilir")
        kip[0] = "gec"
        tutulan.pop().abort()

    # 5) Kaydedilmemiş bir şey yokken sorulmaz
    ac()
    cik()
    giris_ekrani.wait_for()
    denetle(True, "kaydedilmemiş bir şey yokken sorulmaz")
    s.close()
    b.context.close()


def ayni_adli_hesap(adres, t):
    """Kullanıcı pasife alınınca aynı adlı ikinci etkin hesap ekranda söylenir, kapatılmaz (iki dilde)."""
    b = iki_yonetici(t, adres)
    s = t.new_page()
    s.goto(adres + "/")
    gir(s, "admin")
    durum = lambda: api(b, "/api/state")["b"]
    d = durum()
    u = next(x for x in d["users"] if x["username"] == "teknik")
    for ad in ("teknik.iki", "teknik.uc"):
        r = api(b, "/api/command", {"version": d["version"], "action": "user", "username": ad, "name": u["name"].upper(), "department": u["department"], "directorate": u["directorate"], "role": "employee", "manager": ""})
        denetle(r["s"] == 200, ad + " açıldı", r)
    for dil, kisi, metin in (("tr", "teknik", "Aynı adla açık başka hesap var: teknik.iki, teknik.uc."), ("en", "teknik.uc", "Another active account has the same name: teknik.iki.")):
        s.goto(adres + "/?lang=" + dil)
        s.wait_for_selector(".sidebar nav button", state="attached")
        s.evaluate("() => document.querySelector('[data-ekran=users]').click()")
        satir = s.locator("tr", has=s.get_by_text(re.compile(r"(^|\s|@)" + re.escape(kisi) + r"(\s|$)"))).first
        satir.get_by_role("button", name=re.compile("Düzenle|Edit")).first.click()
        s.locator(".modal input[type=checkbox]").last.uncheck()
        s.locator(".modal-footer button").last.click()
        denetle(bekle(s, lambda: s.get_by_text(metin).count()), f"{dil}: aynı adlı hesap söylenir", s.locator("[role=status], .toast").all_inner_texts()[:4])
    acik = {x["username"] for x in durum()["users"] if x["active"]}
    denetle("teknik.iki" in acik and not {"teknik", "teknik.uc"} & acik, "öteki hesap kapatılmaz", acik)
    s.close()
    b.context.close()


def kayit_409(adres, t):
    basarisiz_kayit(adres, t, "409")


def kayit_500(adres, t):
    basarisiz_kayit(adres, t, "500")


def kayit_ag(adres, t):
    basarisiz_kayit(adres, t, "ag")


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
    p.add_argument("--yalniz", default="", help="yalnız bu senaryo (işlev adı)")
    p = p.parse_args()
    veri = tempfile.mkdtemp(prefix="ivme-kayit-")
    try:
        with Sunucu(veri, p.kapi, 1500), sync_playwright() as pw:
            t = pw.chromium.launch(args=["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"])
            for dene in (sirada_kayit, bekleyen_ustune_yazmaz, ekrandan_cikinca, yalanci_cakisma, bekleyen_liste, kayit_409, kayit_500, kayit_ag, uc_sekme, yenilenirken_basilan, ekrandan_cikan_kayit, yaniti_kaybolan, oturum_degisimi, cikis_sorusu, ayni_adli_hesap, hesap_degisimi):
                if p.yalniz and dene.__name__ != p.yalniz:
                    continue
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
