#!/usr/bin/env python3
"""Kör testte çıkan iki ekran hatası (29 Aralık 2026).
1) Sol menü: 786 px yükseklikte yöneticinin menüsü ekrana sığmıyor ve kaymıyordu; çıkış ile TR/EN düğmesine ulaşılamıyordu.
   Her rolde, kısa ekranlarda çıkış ve dil düğmesi kaydırmadan görünür ve tıklanır; menünün her öğesine ulaşılır.
2) Yanıtı kaybolan gönderim: sunucu öneriyi kaydeder, yanıt gelmez; kişi yeniden "Öneriyi gönder"e basınca ikinci öneri
   açılıyordu. Sayfa yenilendikten sonra taslaktan yeniden göndermek de tek öneri bırakır; metni değişen öneri yeni öneridir.
Kullanım: python3 tests/ekran/kor_test_acil.py http://127.0.0.1:8799 (vitrin kipinde açık uygulama)"""
import re
import sys

from playwright.sync_api import sync_playwright

ADRES = sys.argv[1].rstrip("/")
ROLLER = ["calisan", "ekip.lideri", "on.lojistik", "op.lojistik", "mudur.lojistik", "k16", "ik", "admin"]
# Dizüstü %125 ölçek (882×786), 1366×768 ekranda tarayıcı çubukları (1366×620), en dar bilgisayar görünümü
BOYLAR = [(882, 786), (1366, 620), (1102, 786), (390, 700)]
hatalar = []


def denetle(kosul, ileti):
    if not kosul:
        hatalar.append(ileti)
        print("HATA:", ileti)


def gir(s, kisi):
    s.wait_for_load_state("networkidle")
    s.evaluate(
        "u => fetch('/api/auth', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({action:'showcase', username:u})})",
        kisi,
    )
    s.goto(ADRES + "/")
    s.wait_for_selector(".sidebar nav button", state="attached", timeout=30_000)


# Düğmenin ortasına basılınca gerçekten o düğme mi alıyor (ekran içinde ve üstü kapalı değil)?
BASILIR = """e => { const r = e.getBoundingClientRect(); const x = r.left + r.width/2, y = r.top + r.height/2;
  if (y < 0 || y > innerHeight || r.bottom > innerHeight + 1) return false; const h = document.elementFromPoint(x, y); return !!h && (h === e || e.contains(h)); }"""

with sync_playwright() as p:
    t = p.chromium.launch()
    # Tek bağlam: vitrin bir ağ adresinden saatte 20 deneme alanı açar, her ekrana ayrı alan sınırı doldurur.
    b = t.new_context(locale="tr-TR")
    s = b.new_page()
    s.route("**/olcum.ysfdurak.com/**", lambda r: r.abort())
    s.goto(ADRES + "/")
    for rol in ROLLER:
        for en, boy in BOYLAR:
            s.set_viewport_size({"width": en, "height": boy})
            gir(s, rol)
            if en < 761:
                s.locator('[aria-label="Menüyü aç"]').click()
                s.wait_for_timeout(350)
            yer = f"{rol} {en}×{boy}"
            for ad, secici in [("çıkış", '.sidebar [aria-label="Çıkış yap"]'), ("TR", ".sidebar button[lang=tr]"), ("EN", ".sidebar button[lang=en]")]:
                denetle(s.locator(secici).evaluate(BASILIR), f"{yer}: {ad} düğmesi kaydırmadan görünmüyor")
            menu = s.locator(".sidebar nav button, .sidebar .sidebar-new, .sidebar .sidebar-feedback")
            for i in range(menu.count()):
                m = menu.nth(i)
                m.evaluate("e => e.scrollIntoView({block: 'center'})")
                denetle(m.evaluate(BASILIR), f"{yer}: menüde '{m.inner_text().strip()}' öğesine ulaşılamıyor")
    b.close()
    print("Sol menü denetlendi:", len(BOYLAR) * len(ROLLER), "ekran")

    b = t.new_context(viewport={"width": 390, "height": 780}, locale="tr-TR", is_mobile=True, has_touch=True)
    s = b.new_page()
    s.set_default_timeout(15_000)
    s.route("**/olcum.ysfdurak.com/**", lambda r: r.abort())
    s.goto(ADRES + "/")
    gir(s, "calisan")

    def say(baslik):
        return s.evaluate("b => fetch('/api/state').then(r => r.json()).then(r => r.state.proposals.filter(p => p.title === b).length)", baslik)

    def ileri():
        s.get_by_role("button", name="Devam et").click()
        s.wait_for_timeout(400)

    def yaz(baslik):
        s.locator(".mobile-bottom-nav button", has_text="Öneri ver").click()
        s.get_by_label(re.compile("Önerine bir başlık")).fill(baslik)
        s.get_by_label(re.compile("Öneri hangi bölüme")).select_option("Depolama")
        s.get_by_label(re.compile("İyileştirme alanı")).select_option("Kalite")
        s.get_by_label(re.compile("Şu anda ne oluyor")).fill("Yanıtı kaybolan gönderim denemesi: " + baslik)
        ileri()
        s.get_by_label(re.compile("Çözüm önerin")).fill("Aynı gönderim ikinci kez kaydedilmesin.")
        ileri()

    gonder = s.get_by_role("button", name=re.compile("Öneriyi gönder"))

    def yanitsiz_gonder():
        kesildi = []

        def kes(r):
            if r.request.method == "POST" and not kesildi:
                kesildi.append(1)
                r.fetch()  # sunucu işler
                r.abort("connectionreset")  # yanıt telefona ulaşmaz
            else:
                r.continue_()

        s.route("**/api/command", kes)
        gonder.click()
        s.get_by_text("Bağlantı kurulamadı").first.wait_for()
        s.unroute("**/api/command")

    yaz("Yanıtsız gönderim bir")
    yanitsiz_gonder()
    gonder.click()
    s.get_by_text("zaten kaydedilmişti").first.wait_for()
    denetle(say("Yanıtsız gönderim bir") == 1, f"yeniden gönderince {say('Yanıtsız gönderim bir')} öneri oluştu")

    s.get_by_label("Detayı kapat").click()
    yaz("Yanıtsız gönderim iki")
    yanitsiz_gonder()
    gir(s, "calisan")  # sayfa yenilendi: taslak ve gönderim kimliği geri gelir
    s.locator(".mobile-bottom-nav button", has_text="Öneri ver").click()
    denetle(s.get_by_label(re.compile("Önerine bir başlık")).input_value() == "Yanıtsız gönderim iki", "taslak geri gelmedi")
    ileri()
    ileri()
    gonder.click()
    s.get_by_text("zaten kaydedilmişti").first.wait_for()
    denetle(say("Yanıtsız gönderim iki") == 1, "sayfa yenilendikten sonra yeniden gönderince ikinci öneri oluştu")

    s.get_by_label("Detayı kapat").click()
    yaz("Yanıtsız gönderim üç")
    yanitsiz_gonder()
    s.get_by_role("button", name="Geri", exact=True).click()
    s.get_by_role("button", name="Geri", exact=True).click()
    s.get_by_label(re.compile("Önerine bir başlık")).fill("Bambaşka bir öneri")
    ileri()
    ileri()
    gonder.click()
    s.get_by_text("numaralı önerin gönderildi").first.wait_for()
    denetle(say("Bambaşka bir öneri") == 1, "metni değişen öneri eskisinin tekrarı sanıldı, kayboldu")
    b.close()
    t.close()

if hatalar:
    sys.exit(f"{len(hatalar)} hata")
print("Kör test acil ekran denetimi geçti: sol menü her rolde ulaşılır, yanıtı kaybolan gönderim tek öneri.")
