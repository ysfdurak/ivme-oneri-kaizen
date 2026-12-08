"""İvme tarayıcı senaryosu: yük testinin rol katmanı ve kullanıcı gibi deneyen ajanın giriş yolu.

Canlı demoda (vitrin) ziyaretçi rol düğmesiyle kendi alanına girer. Sahadaki kullanım (alan uzmanı gözüyle):
çalışanlar telefondan öneri yazar ve önerisinin nerede olduğuna bakar; ön değerlendirici ve bölüm sorumlusu
masaüstünde gelen önerileri okur; müdür raporlara bakar. Öneri yazmak 2-4 dk düşünmektir; senaryo formu
gerçek metinle doldurur ve gönderir.
k6 katmanı ayrıdır (tools/yuk-testi/senaryo.js); bu dosya ortak ajanın (yuk/ajan.py) ve tarayıcı katmanının girişidir.
"""
import random

ROLLER = {"calisan": 8, "ondeg": 2, "mudur": 1}
ROL_EKRAN = {"calisan": 390, "ondeg": 1280, "mudur": 1280}
ROL_DUGME = {"calisan": "Çalışan", "ondeg": "Ön değerlendirme", "mudur": "Müdür"}
ADRES = {}
BASLIK = ["Rampa 3 forklift bekleme süresi", "Toplama listesinde raf sırası", "Şarj alanında kablo karmaşası",
          "Kalite giriş masasında çift kontrol", "Sevkiyat etiketinin yeri"]
SORUN = ["Forkliftler rampa önünde sıra bekliyor, her yüklemede birkaç dakika kayıp oluyor.",
         "Liste raf sırasına göre değil, toplayıcı aynı koridoru iki kez yürüyor.",
         "Kablolar yerde, geçişte takılma riski var ve şarj sırası karışıyor."]
COZUM = ["Bekleme şeridi ve çağrı ışığı koyalım.", "Listeyi adres sırasına göre basalım.",
         "Kabloları tavandan sarkan makaralara alalım."]


def basla(sayfa, adres, rol):
    ADRES[id(sayfa)] = adres
    # Her sanal ziyaretçi ayrı IP'den gelir (k6 senaryosuyla aynı): vitrinde IP başına saatte 20 alan sınırı var
    # (lib/vitrin.ts). Yerel workerd bu başlığa güvenir; Cloudflare'de başlığı istemci değil Cloudflare yazar.
    sayfa.set_extra_http_headers({"cf-connecting-ip": f"10.{random.randrange(256)}.{random.randrange(256)}.{random.randrange(1, 255)}"})
    sayfa.goto(adres)
    sayfa.get_by_role("button", name=ROL_DUGME[rol]).click()
    sayfa.wait_for_selector("main h1, main h2")


def menu(sayfa, *adlar):
    # Masaüstünde yan menü, telefonda alt çubuk: aynı hedefin görünen ilk bağlantısına tıklanır
    sayfa.wait_for_selector("nav a:visible, nav button:visible")
    for deneme in range(3):
        if deneme:
            sayfa.wait_for_timeout(700)
        for ad in adlar:
            hedef = sayfa.locator("nav a:visible, nav button:visible").filter(has_text=ad)
            if hedef.count():
                # force: gönderim sonrası bildirim kısa süre alt çubuğun üstünde kalır
                hedef.first.click(force=True)
                sayfa.wait_for_timeout(500)
                return
        # Telefonda tam menü çekmecededir: "Menüyü aç" ile açılır
        ac = sayfa.get_by_role("button", name="Menüyü aç").locator("visible=true")
        if ac.count():
            ac.first.click()
    raise AssertionError(f"menüde görünür değil: {adlar}")


def merkez(sayfa):
    menu(sayfa, "Çalışma merkezim", "Ana sayfa")
    sayfa.wait_for_selector("text=Önerilerin nerede?")


def oneriler(sayfa):
    menu(sayfa, "Öneriler")
    sayfa.wait_for_selector("text=Tüm öneriler")


def oneri_ver(sayfa):
    sayfa.get_by_role("button", name="Öneri ver").first.click()
    sayfa.wait_for_selector("text=Neyi iyileştirebiliriz?")
    m = sayfa.locator("main")
    m.get_by_label("Önerine bir başlık ver").fill(random.choice(BASLIK))
    m.get_by_label("Öneri hangi bölüme?").select_option(label=random.choice(["Sevkiyat", "Toplama", "Depolama", "Mal Kabul"]))
    m.get_by_label("İyileştirme alanı").select_option(label=random.choice(["Verimlilik", "İş güvenliği", "Ergonomi"]))
    m.get_by_label("Şu anda ne oluyor?").fill(random.choice(SORUN))
    m.get_by_role("button", name="Devam et").click()
    sayfa.wait_for_selector("text=Sence nasıl daha iyi olur?")
    m.get_by_label("Çözüm önerin").fill(random.choice(COZUM))
    m.get_by_role("button", name="Devam et").click()
    sayfa.wait_for_selector("text=Göndermeye hazır mı?")
    m.get_by_role("button", name="Öneriyi gönder").click()
    sayfa.wait_for_selector("text=Tüm öneriler")


def raporlar(sayfa):
    menu(sayfa, "Raporlar")
    sayfa.wait_for_selector("main h1, main h2")


ADIMLAR = {
    "calisan": [("merkez", merkez), ("oneri_ver", oneri_ver), ("oneriler", oneriler)],
    "ondeg": [("oneriler", oneriler), ("oneriler", oneriler)],
    "mudur": [("oneriler", oneriler), ("raporlar", raporlar)],
}
