#!/usr/bin/env python3
"""Tanımlar'da kendiliğinden kaydedilen listeler, işlemler rastgele sırayla gelince de doğru kalır (1 Ocak 2027).

Ekleme, silme, ad değiştirme, ekrandan çıkma ve dönme, çıkış yapıp aynı sekmede başkasının girmesi; isteklerin gecikmesi, başarısız olması ya da yazılıp yanıtının kaybolması ve öteki sekmenin eklemesi
tohumla karıştırılır. Tek tek yazılan senaryolar (kayit_kaybi_testi.py) her seferinde bir birleşimi kaçırıyordu. Sonunda sunucudaki
liste yapılanın aynısı olmalı: eklenen kaybolmaz, silinen geri gelmez, hiçbir şey çoğalmaz, hiçbir istek başkasının hesabıyla gitmez.
Önce `pnpm build`. Kullanım: python tests/ekran/rastgele_kayit_testi.py [--kapi 8794] [--tohum 1] [--adet 6] [--adim 14]"""
import argparse
import os
import random
import shutil
import sys
import tempfile

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arsiv_testi import Sunucu  # noqa: E402
from kayit_kaybi_testi import api, bekle, cikis, gir, giris, iki_yonetici, tanim_ac  # noqa: E402

KIPLER = ["gec", "gec", "gec", "tut", "tut", "500", "kayip"]  # kayip: sunucu yazar, yanıt gelmez
HEPSINI_AC = "() => { for (const id of ['tanim-ret', 'tanim-lokasyonlar']) for (let e = document.getElementById(id); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }"


def kos(adres, t, tohum, adim):
    z = random.Random(tohum)
    b = iki_yonetici(t, adres)  # öteki sekme ayrı tarayıcıda: çıkış onu etkilemez
    # Önceki tohumun ekledikleri temizlenir (listelerde madde sınırı var).
    a = api(b, "/api/state")["b"]["state"]["settings"]
    for islem in ({"action": "defineLocations", "locations": [x for x in a["locations"] if not x.startswith("Madde ")]},
                  *([{"action": "defineList", "key": "rejectReasons", "items": [x for x in a["lists"]["rejectReasons"] if not x["name"].startswith("Madde ")]}] if (a.get("lists") or {}).get("rejectReasons") else [])):
        r = api(b, "/api/command", {"version": api(b, "/api/state")["b"]["version"], **islem})
        assert r["s"] == 200, r
    s = t.new_page()
    s.goto(adres + "/")
    gir(s, "admin")
    hatalar, izler, tutulan, son, donebilir = [], [], [], [False], set()
    s.on("pageerror", lambda e: hatalar.append("sayfa hatası: " + str(e)))

    kim = ["admin"]  # ekrandaki kişi; giriş ekranında None
    izinli = set()  # bu kişinin göndermesi beklenen adlar: kendi yazdığı ve sunucuda olan

    def govde(r):
        g = r.request.post_data_json
        return {x for x in (g.get("locations") or [x["name"] for x in g.get("items", [])]) if x.startswith("Madde ")}

    def yol(r):
        sahip = r.request.headers.get("x-ivme-hesap")
        if sahip != kim[0] or govde(r) - izinli:
            hatalar.append(f"başkasının isteği: ekranda {kim[0]}, gönderen {sahip}, yabancı {sorted(govde(r) - izinli)}")
        kip = "gec" if son[0] else z.choice(KIPLER)
        izler.append(f"[{r.request.post_data_json['action']}:{kip}]")
        if kip == "tut":
            tutulan.append(r)
        elif kip == "500":
            r.fulfill(status=500, json={"error": "deneme 500"})
        elif kip == "kayip":
            g = r.request.post_data_json
            # Yazıldığı bilinmeden silinen satır, gelen kayıtta başkasının eklediği gibi görünür ve durur; kişi yeniden siler.
            donebilir.update(g.get("locations") or [x["name"] for x in g.get("items", [])])
            r.fetch()
            r.abort()
        else:
            r.continue_()

    s.route("**/api/command", yol)
    tanim_ac(s)
    s.evaluate(HEPSINI_AC)
    lok, ret = s.locator("#tanim-lokasyonlar"), s.locator("#tanim-ret")
    ayar = lambda: api(b, "/api/state")["b"]["state"]["settings"]
    nedenler = lambda: [x["name"] for x in (ayar().get("lists") or {}).get("rejectReasons", [])]
    kutular = lambda: ret.locator(".def-items li input[maxlength]").evaluate_all("l => l.map(x => x.value)")
    bas = {"lok": list(ayar()["locations"]), "ret": kutular()}
    benim = {"lok": [], "ret": []}  # yapılanlara göre durması gerekenler
    sira, acik = [0], [True]
    git = lambda ad: s.evaluate("id => document.querySelector(`[data-ekran=${id}]`).click()", ad)
    birak = lambda: s.evaluate("() => document.activeElement?.blur()")

    def ad():
        sira[0] += 1
        x = f"Madde {tohum}-{sira[0]}"
        izinli.add(x)
        return x

    def satir(x):
        k = kutular()
        if x not in k:
            raise AssertionError(f"{x} ekranda yok: {k[-6:]}")
        return ret.locator(".def-items li").nth(k.index(x))

    def lok_ekle():
        x = ad()
        lok.locator("input").last.fill(x)
        lok.locator("form button").click()
        benim["lok"].append(x)
        return x

    def lok_sil():
        x = z.choice(benim["lok"])
        lok.get_by_role("button", name=x + " lokasyonunu kaldır").click()
        benim["lok"].remove(x)
        return x

    def ret_ekle():
        # Kayıt sürerken "Madde ekle" kapalıdır. Basış sayfada yapılır: satırlar kayarken fare başka düğmeye denk gelmesin.
        if not s.evaluate("() => { const d = [...document.querySelectorAll('#tanim-ret button')].find((x) => x.textContent.includes('Madde ekle')); if (d.disabled) return false; d.click(); return true; }"):
            return "(kapalı)"
        x, k = ad(), kutular()
        if "" not in k:
            raise AssertionError(f"eklenen boş satır ekranda yok: {k}")
        ret.locator(".def-items li").nth(k.index("")).locator("input").first.fill(x)
        birak()
        benim["ret"].append(x)
        return x

    def ret_ad():
        x, y = z.choice(benim["ret"]), ad()
        satir(x).locator("input").first.fill(y)
        birak()
        benim["ret"][benim["ret"].index(x)] = y
        return x + " → " + y

    def ret_sil():
        x = z.choice(benim["ret"])
        satir(x).get_by_role("button", name=x + " sil").click()
        benim["ret"].remove(x)
        return x

    def oteki():
        x, tur = ad(), z.choice(["lok", "ret"])
        for _ in range(8):
            d = api(b, "/api/state")["b"]
            a = d["state"]["settings"]
            islem = {"action": "defineLocations", "locations": [*a["locations"], x]} if tur == "lok" else \
                {"action": "defineList", "key": "rejectReasons", "items": [*a["lists"]["rejectReasons"], {"id": "", "name": x, "active": True}]}
            r = api(b, "/api/command", {"version": d["version"], **islem})
            if r["s"] == 200:
                benim[tur].append(x)
                return tur + " " + x
        raise AssertionError(f"öteki sekme kaydedemedi: {r}")

    def cik():
        git("overview")
        lok.wait_for(state="detached")
        acik[0] = False

    def don():
        git("definitions")
        lok.wait_for(state="attached")
        s.evaluate(HEPSINI_AC)
        acik[0] = True

    def yenile():
        s.evaluate("() => window.dispatchEvent(new Event('focus'))")

    def kisi():
        """Çıkılır, aynı sekmede başkası (ya da yönetici olmayan, ya da aynı kişi) girer. Çıkanın bekleyenleri bırakılır."""
        cikis(s)
        kim[0] = None
        s.wait_for_timeout(z.choice([0, 600, 1800]))
        for yeni in z.choice([["mudur"], ["admin"], ["calisan", "mudur"], ["calisan", "admin"]]):
            if kim[0]:
                cikis(s)
                kim[0] = None
            izinli.clear()
            izinli.update(sunucuda())
            kim[0] = yeni
            giris(s, yeni)
            # Yoldakiler şimdi sonuçlanır: biri yazılabilir (çıkmadan gönderilmişti), düşen yeniden denenmez.
            while tutulan:
                r = tutulan.pop(0)
                if z.random() < 0.5:
                    r.fulfill(status=500, json={"error": "deneme 500"})
                else:
                    izinli.update(govde(r))
                    r.continue_()
            s.wait_for_timeout(2200)
            if s.locator(".error").count():
                hatalar.append("girenin ekranında hata: " + s.locator(".error").first.inner_text())
        # Kaydedilmemiş olanlar çıkışta bırakıldı: bundan sonra doğru olan sunucudakidir.
        a = ayar()
        benim["lok"] = [x for x in a["locations"] if x not in bas["lok"]]
        benim["ret"] = [x for x in nedenler() if x not in bas["ret"]]
        izinli.update(sunucuda())
        don()
        yenile()
        s.wait_for_timeout(500)
        return " → ".join([kim[0]])

    def sunucuda():
        return set(ayar()["locations"]) | set(nedenler())

    def serbest():
        r = tutulan.pop(0)
        r.fulfill(status=500, json={"error": "deneme 500"}) if z.random() < 0.25 else r.continue_()

    try:
        # Listeler sunucuda ilk kez yazılsın; öteki sekme de onun üzerine eklesin.
        d = api(b, "/api/state")["b"]
        if not (d["state"]["settings"].get("lists") or {}).get("rejectReasons"):
            son[0] = True
            bekle(s, lambda: ret.get_by_role("button", name="Madde ekle").is_enabled())
            x = ret_ekle()
            bekle(s, lambda: x in nedenler())
            s.wait_for_timeout(600)
            son[0] = False
        for _ in range(adim):
            # Ekranda olmayan (öteki sekmenin yeni eklediği) maddeye dokunulmaz; kişinin yazdığı ise ekranda olmalı.
            secenek = [serbest] * 3 if tutulan else []
            if acik[0]:
                gorunen = set(kutular()) | set(lok.locator(".person-chip").evaluate_all("l => l.map(x => x.firstChild.textContent)"))
                secenek += [lok_ekle] * 3 + [ret_ekle] * 3 + [cik] * 3 + [yenile]
                secenek += [lok_sil] if benim["lok"] and set(benim["lok"]) <= gorunen else []
                secenek += [ret_ad] * 2 + [ret_sil] if benim["ret"] and set(benim["ret"]) <= gorunen else []
            else:
                secenek += [don] * 4
            secenek += [oteki, kisi]
            f = z.choice(secenek)
            izler.append(f"{f.__name__} {f() or ''}".strip())
            s.wait_for_timeout(z.choice([0, 50, 300, 700, 1200]))
        # Son: ağ düzelir, kişi Tanımlar'a döner ve kaydedilemeyenleri yeniden dener.
        son[0] = True
        izler.append("| son")
        while tutulan:
            tutulan.pop(0).continue_()
        if not acik[0]:
            don()
        yeniden = s.get_by_role("button", name="Yeniden dene")
        fark = lambda: {k: (sorted(set(bas[k] + benim[k]) - set(v)), sorted(x for x in v if (x not in bas[k] + benim[k] and x not in donebilir) or v.count(x) > 1))
                        for k, v in (("lok", ayar()["locations"]), ("ret", nedenler()))}
        temiz = lambda f: not any(x for v in f.values() for x in v)
        for _ in range(40):
            f = fark()
            if temiz(f):
                break
            # Düğme kayıt sürdükçe görünüp kaybolur; sayfada basılır.
            s.evaluate("() => [...document.querySelectorAll('.kayit-durumu button')].find((x) => x.textContent.includes('Yeniden dene'))?.click()")
            yenile()
            s.wait_for_timeout(400)
        if not temiz(f):
            hatalar.append(f"kaybolan / fazla: {f}")
        else:
            bekle(s, lambda: not yeniden.count(), 6)
            yenile()
            s.wait_for_timeout(400)
            k = [x for x in kutular() if x in bas["ret"] + benim["ret"] or x not in donebilir]
            if sorted(k) != sorted(bas["ret"] + benim["ret"]):
                hatalar.append(f"ekran sunucudan farklı: {k}")
    except Exception as e:  # noqa: BLE001
        hatalar.append(str(e)[:400])
    print(("GEÇTİ " if not hatalar else "KALDI ") + f"tohum {tohum} ({adim} işlem)" + ("" if not hatalar else "\n  " + "\n  ".join(hatalar) + "\n  " + " · ".join(izler)), flush=True)
    b.context.close()
    son[0] = True
    s.close(run_before_unload=False)
    return not hatalar


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--kapi", type=int, default=8794)
    p.add_argument("--tohum", type=int, default=1)
    p.add_argument("--adet", type=int, default=6)
    p.add_argument("--adim", type=int, default=14)
    p = p.parse_args()
    veri = tempfile.mkdtemp(prefix="ivme-rastgele-")
    kotu = 0
    try:
        with Sunucu(veri, p.kapi, 1500), sync_playwright() as pw:
            t = pw.chromium.launch(args=["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"])
            for i in range(p.tohum, p.tohum + p.adet):
                c = t.new_context(viewport={"width": 1366, "height": 900}, locale="tr-TR")
                c.set_default_timeout(8_000)
                kotu += not kos(f"http://127.0.0.1:{p.kapi}", c, i, p.adim)
                c.close()
            t.close()
    finally:
        shutil.rmtree(veri, ignore_errors=True)
    if kotu:
        sys.exit(f"{kotu} tohum hatalı")
    print(f"{p.adet} rastgele sıra: eklenen kaybolmuyor, silinen geri gelmiyor, çoğalan yok.")
