#!/usr/bin/env python3
"""Kör test kararlarının ekran akışı (29 Aralık 2026), telefon ve masaüstü boyunda, vitrin kipinde:
öneri → bölüm düzeltme → tip seçerek kabul → aksiyon → kalemli kazanç → yaygınlaştırma → müdürün kazancı değiştirmesi → puan;
yeni bölüm havuzu ve matris, Tanımlar'da otomatik kayıt, geri alma ve "Uygula", Excel dosyaları.
Kullanım: python3 tests/ekran/kararlar_testi.py http://127.0.0.1:8799 [ekran görüntüsü klasörü]"""
import io
import re
import sys
import zipfile

from playwright.sync_api import sync_playwright

ADRES = sys.argv[1].rstrip("/")
KLASOR = sys.argv[2] if len(sys.argv) > 2 else None
hatalar = []


def denetle(kosul, ileti):
    if not kosul:
        hatalar.append(ileti)
        print("HATA:", ileti)


def dene(en, boy, dokunmatik):
    yer = f"{en} px"
    b = t.new_context(viewport={"width": en, "height": boy}, locale="tr-TR", is_mobile=dokunmatik, has_touch=dokunmatik, accept_downloads=True)
    s = b.new_page()
    s.set_default_timeout(12_000)
    s.route("**/olcum.ysfdurak.com/**", lambda r: r.abort())
    s.on("pageerror", lambda e: denetle(False, f"{yer}: sayfa hatası {e}"))
    s.goto(ADRES + "/")
    n = [0]

    def cek(ad):
        if KLASOR:
            n[0] += 1
            s.screenshot(path=f"{KLASOR}/{en}-{n[0]:02d}-{ad}.png")

    def gir(kisi):
        s.wait_for_load_state("networkidle")
        s.evaluate("u => fetch('/api/auth', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({action:'showcase', username:u})})", kisi)
        s.goto(ADRES + "/")
        s.wait_for_selector(".sidebar nav button", state="attached", timeout=30_000)
        s.wait_for_timeout(600)

    def durum():
        return s.evaluate("() => fetch('/api/state').then(r => r.json()).then(r => r.state)")

    def oneri(kimlik):
        return next(p for p in durum()["proposals"] if p["id"] == kimlik)

    def kullanici(kimlik):
        return s.evaluate("id => fetch('/api/state').then(r => r.json()).then(r => r.users.find(u => u.id === id))", kimlik)

    def menu(id_):
        s.evaluate("id => document.querySelector(`[data-ekran=${id}]`).click()", id_)
        s.wait_for_timeout(700)

    def ac(kimlik):
        s.goto(ADRES + "/?oneri=" + kimlik)
        s.locator(".drawer h2").first.wait_for()
        s.wait_for_timeout(500)

    def pencere(dugme):
        s.locator(".drawer").get_by_role("button", name=dugme, exact=True).first.click()
        s.locator(".modal").wait_for()
        s.wait_for_timeout(200)
        if dokunmatik:
            odak = s.evaluate("() => document.activeElement.tagName")
            denetle(odak not in ("TEXTAREA", "INPUT"), f"{yer}: '{dugme}' penceresi klavyeyi açıyor ({odak})")

    def gonder():
        s.locator(".modal-footer button").last.click()
        s.locator(".modal").wait_for(state="detached")
        s.wait_for_timeout(300)

    # Etiketin metnine ipucu ve seçenekler de girer: adla başlayan alan aranır.
    alan = lambda ad: s.locator(".modal").get_by_label(re.compile(r"^\s*" + re.escape(ad))).first

    # Rollerin hangi kullanıcı olduğu vitrin verisinden: kimlik → kullanıcı adı yöneticide görünür.
    gir("admin")
    adlar = {u["id"]: u["username"] for u in s.evaluate("() => fetch('/api/state').then(r => r.json()).then(r => r.users)")}

    # 1) Öneri: birlikte öneren ve benzer öneri ilk adımda
    gir("calisan")
    menu("new") if s.locator("[data-ekran=new]").count() else s.get_by_role("button", name="Öneri ver").locator("visible=true").first.click()
    m = s.locator("main")
    m.get_by_label("Önerine bir başlık ver").fill("Palet etiketinin yüklemeden önce okutulması")
    m.get_by_label("Öneri hangi bölüme?").select_option(label="Sevkiyat")
    m.get_by_label("İyileştirme alanı").select_option(label="Kalite")
    denetle(m.get_by_text("Öneriyi birlikte verdiğin kişiler").is_visible(), f"{yer}: birlikte öneren ilk adımda yok")
    m.get_by_label("Şu anda ne oluyor?").fill("Palet etiketleri yüklemeden önce yalnız gözle kontrol ediliyor, bazı paletler yanlış araca yükleniyor.")
    m.locator(".similar-panel").wait_for(timeout=8000)
    denetle(m.locator(".similar-ozet").count() > 0, f"{yer}: benzer önerinin kısa açıklaması yok")
    cek("oneri-benzer")
    m.get_by_role("button", name="Devam et").click()
    m.get_by_label("Çözüm önerin").fill("Etiket el terminaliyle okutulsun.")
    m.get_by_role("button", name="Devam et").click()
    with s.expect_response(lambda r: "/api/command" in r.url) as y:
        m.get_by_role("button", name="Öneriyi gönder").click()
    yanit = y.value.json()
    kimlik = yanit["id"]
    denetle("durum" in yanit, f"{yer}: işlem yanıtı ekranın yeni durumunu taşımıyor (ikinci istek gerekir)")

    # 2) Ön değerlendirme: bölüm ve alan düzeltilir, hak harcanmaz
    p = oneri(kimlik)
    gir(adlar[p["owner"]])
    ac(kimlik)
    pencere("Bölümü / alanı düzelt")
    alan("Bölüm *").select_option(label="Toplama")
    alan("İyileştirme alanı *").select_option(label="Verimlilik")
    cek("duzelt")
    gonder()
    p = oneri(kimlik)
    denetle((p["operation"], p["category"], p.get("forwards")) == ("Toplama", "Verimlilik", None), f"{yer}: düzeltme {p['operation']}, {p['category']}, {p.get('forwards')}")
    ac(kimlik)
    pencere("Kabul et")
    kutu = s.locator(".modal .info-strip").first.evaluate("e => getComputedStyle(e).display")
    denetle(kutu == "block", f"{yer}: bilgi kutusundaki cümle sütunlara bölünüyor ({kutu})")
    farkli = s.locator(".modal").get_by_label("Farklıysa nedeni")
    s.wait_for_timeout(1200)
    if farkli.count():
        farkli.fill("Başka masanın konusu")
    cek("kabul")
    gonder()

    # Ön değerlendirici kararını verince öneri, sayfa yenilenmeden listesinden çıkar (30 Aralık 2026 kararı)
    s.wait_for_timeout(500)
    denetle(s.locator(".drawer").count() == 0, f"{yer}: değerlendirilen önerinin ayrıntısı ön değerlendiricide açık kaldı")
    denetle(kimlik not in [x["id"] for x in durum()["proposals"]], f"{yer}: ön değerlendirici değerlendirdiği öneriyi hâlâ görüyor")
    menu("list")
    denetle(s.get_by_role("tab", name="Önerilerim").get_attribute("aria-selected") == "true", f"{yer}: ön değerlendiricide Önerilerim açılmadı")
    denetle(s.get_by_role("tab", name="İşlem yaptıklarım").count() == 0, f"{yer}: ön değerlendiricide 'İşlem yaptıklarım' sekmesi duruyor")
    denetle(s.locator("main").get_by_text(kimlik).count() == 0, f"{yer}: değerlendirilen öneri listede duruyor")
    cek("on-degerlendirici-listesi")
    s.goto(ADRES + "/?oneri=" + kimlik)
    s.get_by_text("görme yetkin yok").first.wait_for()

    # 3) Bölüm sorumlusu: tip zorunlu, aksiyon, kazanç
    gir("admin")
    p = oneri(kimlik)
    gir(adlar[p["owner"]])
    ac(kimlik)
    pencere("Kabul et")
    s.locator(".modal-footer button").last.click()
    denetle(s.locator(".modal").count() == 1, f"{yer}: öneri tipi seçilmeden kabul edildi")
    alan("Öneri tipi *").select_option(label="Süreç geliştirme")
    gonder()
    p = oneri(kimlik)
    s.evaluate(
        """async ([id, owner]) => { const v = (await (await fetch('/api/state')).json()).version;
        const r = await fetch('/api/command', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({action:'addAction', id, title:'Ekranı tak', owner, due:'2099-12-01', version:v})}); if (!r.ok) throw Error(await r.text()) }""",
        [kimlik, p["owner"]],
    )
    ac(kimlik)
    s.locator(".detail-tabs button", has_text="Aksiyonlar").click()
    s.locator(".task-card").get_by_role("button", name="Kapat").click()
    s.locator(".modal").get_by_label(re.compile("Yapıldı")).first.check()
    gonder()
    p = oneri(kimlik)
    denetle(p["status"] == "Kazanç girişi", f"{yer}: son aksiyondan sonra {p['status']}")
    gir(adlar[p["owner"]])
    ac(kimlik)
    pencere("Kazanç gir")
    tutar = s.locator(".modal").get_by_label(re.compile(r"^Kazanç tutarı"))
    tutar.press_sequentially("150000")
    denetle(tutar.input_value() == "150.000", f"{yer}: tutar kutusunda {tutar.input_value()}")
    alan("Malzeme").press_sequentially("4500,5")
    alan("İşçilik").press_sequentially("1000")
    denetle("5.501" in s.locator(".maliyet-kalemleri .muted").inner_text() or "5.500" in s.locator(".maliyet-kalemleri .muted").inner_text(), f"{yer}: maliyet toplamı {s.locator('.maliyet-kalemleri .muted').inner_text()}")
    cek("kazanc")
    s.locator(".modal").get_by_label("Kazanç türü").select_option(label="Zaman")
    denetle(tutar.count() == 0 and s.locator(".maliyet-kalemleri").count() == 0 and s.locator(".modal").get_by_text("Yıllık").count() == 0, f"{yer}: parasal olmayan kazançta hesap alanı duruyor")
    cek("kazanc-zaman")
    s.locator(".modal").get_by_label("Kazanç türü").select_option(label="Parasal")
    alan("Hesaplama açıklaması *").fill("Günde 40 geçiş, yılda 300 gün.")
    gonder()
    p = oneri(kimlik)
    denetle((p["gain"]["amount"], p["gain"]["cost"]) == (150000, 5500.5), f"{yer}: kazanç {p['gain']['amount']}, {p['gain']['cost']}")
    # Yaygınlaştırma
    gir(adlar[p["evaluator"]])
    ac(kimlik)
    s.locator(".detail-tabs button", has_text="Kazanç").click()
    pencere("Uygulandığı bölümleri yaz")
    alan("Sevkiyat").check()
    cek("yayginlastirma")
    gonder()
    p = oneri(kimlik)
    if p["gain"].get("evaluatorPending"):
        ac(kimlik)
        s.locator(".drawer").get_by_role("button", name="Kazancı onayla").click()
        s.wait_for_timeout(1500)
        p = oneri(kimlik)

    # 4) Müdür kazancı değiştirir ve onaylar
    gir(adlar[p["owner"]])
    ac(kimlik)
    pencere("Kazancı değiştir")
    tutar = s.locator(".modal").get_by_label(re.compile(r"^Kazanç tutarı"))
    denetle(tutar.input_value() == "150.000", f"{yer}: müdürün penceresi eski tutarla açılmadı")
    tutar.fill("120000")
    alan("Neden değiştiriyorsun? *").fill("Yılda 250 iş günü var.")
    cek("mudur-kazanc")
    gonder()
    p = oneri(kimlik)
    denetle(p["gain"]["amount"] == 120000 and p["gain"]["previous"][-1]["amount"] == 150000, f"{yer}: müdür değişikliği {p['gain']['amount']}")
    ac(kimlik)
    s.locator(".drawer").get_by_role("button", name="Kazancı onayla").click()
    s.wait_for_timeout(1500)
    p = oneri(kimlik)
    gir(adlar[p["owner"]])
    ac(kimlik)
    pencere("Puanla ve tamamla")
    ust = s.locator(".modal .score-context").inner_text()
    denetle("120.000" in ust and "Sevkiyat" in ust, f"{yer}: puan penceresinde kazanç ya da yaygınlaştırma yok: {ust!r}")
    cek("puan")
    s.keyboard.press("Escape")

    # 5) Yönetici: yeni bölüm sorumlusuz gelir, satıra basınca açılır, atanınca havuz boşalır
    gir("admin")
    menu("matrix")
    s.get_by_role("button", name="Bölüm ekle").first.click()
    alan("Bölüm adı").fill("Paketleme")
    gonder()
    satir = s.locator(".kart-tablo tr", has_text="Paketleme")
    denetle("Sorumlu bekliyor" in satir.inner_text(), f"{yer}: yeni bölüm sorumlu bekliyor demiyor")
    kutu = satir.get_by_role("button", name="Düzenle").evaluate("e => { const r = e.getBoundingClientRect(); return [r.left, r.right, innerWidth] }")
    denetle(kutu[0] >= 0 and kutu[1] <= kutu[2] + 1, f"{yer}: matriste Düzenle ekran dışında {kutu}")
    cek("matris")
    satir.locator("td").first.click()
    denetle(s.locator(".modal").count() == 1, f"{yer}: satıra basınca pencere açılmıyor")
    s.keyboard.press("Escape")
    menu("overview")
    denetle(s.get_by_text("1 bölüm sorumlu bekliyor").count() > 0, f"{yer}: yöneticide bekleyen iş kartı yok")
    menu("users")
    kutu = s.locator(".kart-tablo").get_by_role("button", name="İzin").first.evaluate("e => { const r = e.getBoundingClientRect(); return [r.left, r.right, innerWidth] }")
    denetle(kutu[0] >= 0 and kutu[1] <= kutu[2] + 1, f"{yer}: Kullanıcılar'da İzin ekran dışında {kutu}")
    s.get_by_label("Kullanıcı ara").fill("Bora")
    denetle(re.search(r"\d+ / \d+ kullanıcı", s.locator(".users-toolbar").inner_text()), f"{yer}: arama sonucu sayısı yazmıyor")
    cek("kullanicilar")
    s.get_by_role("tab", name="Devir geçmişi").click()
    cek("devir")
    denetle(s.locator("#transfer-title").is_visible(), f"{yer}: devir geçmişi sekmesi açılmadı")

    # 6) Tanımlar: ana başlıklar, otomatik kayıt, geri alma, Uygula
    menu("definitions")
    boy_ = s.evaluate("() => document.documentElement.scrollHeight / innerHeight")
    denetle(boy_ < 3, f"{yer}: Tanımlar kapalıyken {boy_:.1f} ekran boyu")
    cek("tanimlar")
    s.locator("#g-yerler > summary").click()
    s.locator("#tanim-lokasyonlar > summary").click()
    once = durum()["settings"]["locations"]
    s.get_by_label("Yeni lokasyon").fill(once[0].lower().replace("i̇", "i") + "  ")
    s.locator("#tanim-lokasyonlar").get_by_role("button", name="Ekle").click()
    denetle(s.get_by_text("Bu lokasyon zaten var").count() == 1, f"{yer}: harf farkıyla aynı lokasyon eklendi")
    s.get_by_label("Yeni lokasyon").fill("Deneme rafı")
    s.locator("#tanim-lokasyonlar").get_by_role("button", name="Ekle").click()
    s.locator("#tanim-lokasyonlar").get_by_text("Kaydedildi").wait_for()
    denetle("Deneme rafı" in durum()["settings"]["locations"], f"{yer}: lokasyon otomatik kaydedilmedi")
    cek("lokasyon")
    s.locator("#tanim-lokasyonlar").get_by_role("button", name="Geri al").click()
    s.wait_for_timeout(3000)
    denetle(durum()["settings"]["locations"] == once, f"{yer}: lokasyon geri alınmadı")
    # Yazarken değil, alandan çıkınca kaydedilir; başka ekrana geçince de kaybolmaz.
    s.locator("#g-oneri > summary").click()
    s.locator("#tanim-tipler > summary").click()
    tip = s.locator("#tanim-tipler")
    tip.get_by_role("button", name="Madde ekle").click()
    s.wait_for_timeout(1500)
    tip.locator(".def-items li input:not([type=checkbox])").last.fill("Maliyet")
    s.wait_for_timeout(1500)
    adlar_ = lambda: [x["name"] for x in (durum()["settings"].get("lists") or {}).get("proposalTypes", [])]
    denetle("Maliyet" not in adlar_(), f"{yer}: yazı bitmeden kaydedildi")
    menu("overview")
    s.wait_for_timeout(3000)
    denetle("Maliyet" in adlar_(), f"{yer}: ekrandan çıkınca madde kayboldu {adlar_()}")
    menu("definitions")
    # Uygula
    if not s.locator("#g-org").get_attribute("open") == "":
        s.locator("#g-org > summary").click()
    s.locator("#tanim-org > summary").click()
    org = s.locator("#tanim-org")
    org.get_by_role("button", name="Departman ekle").click()
    org.get_by_label("Departman adı").last.fill("Deneme departmanı")
    org.locator(".level-table").first.locator("tbody tr").last.locator("select").select_option(index=1)
    denetle("Departman eklenecek: Deneme departmanı" in org.locator(".uygula-farklar").inner_text(), f"{yer}: Uygula neyin değişeceğini yazmıyor")
    cek("uygula")
    menu("overview")
    menu("definitions")
    denetle(s.locator("#tanim-org .uygula-farklar").count() == 1, f"{yer}: uygulanmamış taslak ekrandan çıkınca kayboldu")
    s.locator("#tanim-org").get_by_role("button", name="Uygula", exact=True).click()
    s.wait_for_timeout(2500)
    var = lambda: any(d["name"] == "Deneme departmanı" for d in durum()["settings"]["org"]["departments"])
    denetle(var(), f"{yer}: organizasyon uygulanmadı")
    s.locator("#tanim-org").get_by_role("button", name="Uygulananı geri al").click()
    s.wait_for_timeout(2500)
    denetle(not var(), f"{yer}: uygulanan organizasyon geri alınmadı")

    # 7) Dosyalar gerçek Excel
    menu("list")
    with s.expect_download() as d:
        s.get_by_role("button", name=re.compile("Excel|Dışa aktar")).locator("visible=true").first.click()
    denetle(d.value.suggested_filename.endswith(".xlsx"), f"{yer}: {d.value.suggested_filename}")
    z = zipfile.ZipFile(io.BytesIO(open(d.value.path(), "rb").read()))
    denetle(z.testzip() is None, f"{yer}: xlsx bozuk")
    tablo = z.read("xl/worksheets/sheet1.xml").decode()
    denetle("<v>120000</v>" in tablo and "Öneri tipi" in tablo, f"{yer}: Öneriler dosyasında tutar sayı değil ya da tip sütunu yok")
    b.close()
    print(yer, "tamamlandı")


with sync_playwright() as pw:
    t = pw.chromium.launch()
    for olcu in [(1102, 786, False), (390, 780, True)]:
        dene(*olcu)
if hatalar:
    sys.exit(f"{len(hatalar)} hata")
print("Kör test kararları ekran denetimi geçti (masaüstü ve telefon).")
