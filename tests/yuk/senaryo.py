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
    # Kullanıcı ya uygulamanın ekranını görür ya da giriş ekranında kalıp uyarıyı okur. İkisinden hangisi önce gelirse.
    # Eskiden "main h1, main h2" bekleniyordu: giriş ekranında da eşleşir ve Playwright ilk eşleşeni (telefonda gizli
    # tanıtım başlığı) beklediği için 30 sn sonra adsız bir zaman aşımı veriyordu. Gece yük testinde (9-13 Aralık 2026)
    # asıl neden günlük ziyaretçi alanı sınırıydı ("Canlı demo şu an çok yoğun", lib/vitrin.ts); artık o yazılır.
    sayfa.wait_for_selector("main.main h1:visible, main.main h2:visible, .login-wrap .error:visible")
    uyari = sayfa.locator(".login-wrap .error:visible")
    if uyari.count():
        raise AssertionError(f"{ROL_DUGME[rol]} rolüyle girilemedi: {uyari.first.inner_text()}")


def gorunur(sayfa, metin):
    # Koşul beklenir, süre değil. Yalnız görünen öğe sayılır: aynı metin gizli bir menüde ya da arka planda da olabilir.
    sayfa.get_by_text(metin).locator("visible=true").first.wait_for()


def kapat(sayfa):
    # Açık öneri ayrıntısı (gönderimden sonra açılır) menüyü kilitler (inert): kullanıcı önce "Detayı kapat"a basar.
    x = sayfa.get_by_role("button", name="Detayı kapat").locator("visible=true")
    if x.count():
        x.first.click()
        sayfa.wait_for_selector(".drawer", state="detached")


def ekranda(oge):
    """Öğe yatayda ekranın içinde mi. Kapanmakta olan telefon çekmecesi kayarken (CSS geçişi) öğeleri Playwright'a
    "görünür" gelir ama ekranın solundadır; tıklama "outside of the viewport" ile düşüyordu (25 Aralık 2026, CI'da
    rol × ekran testi: çalışanın Tanınma ve Raporlar'ı). Kullanıcı yalnız ekrandakine dokunabilir."""
    k = oge.bounding_box()
    return bool(k) and k["x"] >= 0 and k["x"] + k["width"] <= oge.page.viewport_size["width"] + 1


def menu(sayfa, *adlar):
    # Masaüstünde yan menü, telefonda alt çubuk: aynı hedefin ekrandaki ilk görünen bağlantısına tıklanır
    kapat(sayfa)
    sayfa.wait_for_selector("nav a:visible, nav button:visible")
    for deneme in range(2):
        for ad in adlar:
            hedef = sayfa.locator("nav a:visible, nav button:visible").filter(has_text=ad)
            for i in range(hedef.count()):
                if ekranda(hedef.nth(i)):
                    # force: gönderim sonrası bildirim kısa süre alt çubuğun üstünde kalır
                    hedef.nth(i).click(force=True)
                    return
        # Telefonda tam menü çekmecededir: "Menüyü aç" ile açılır, hedef kayarak ekrana girene kadar beklenir
        ac = sayfa.get_by_role("button", name="Menüyü aç").locator("visible=true")
        if not ac.count():
            break
        ac.first.click()
        for _ in range(50):
            sayfa.wait_for_timeout(100)
            if any(ekranda(h.nth(i)) for ad in adlar for h in [sayfa.locator("nav a:visible, nav button:visible").filter(has_text=ad)] for i in range(h.count())):
                break
    raise AssertionError(f"menüde görünür değil: {adlar}")


def merkez(sayfa):
    menu(sayfa, "Çalışma merkezim", "Ana sayfa")
    gorunur(sayfa, "Önerilerin nerede?")


def oneriler(sayfa):
    menu(sayfa, "Öneriler")
    gorunur(sayfa, "Tüm öneriler")


def oneri_ver(sayfa):
    kapat(sayfa)
    sayfa.get_by_role("button", name="Öneri ver").locator("visible=true").first.click()
    gorunur(sayfa, "Neyi iyileştirebiliriz?")
    m = sayfa.locator("main")
    baslik = random.choice(BASLIK)
    m.get_by_label("Önerine bir başlık ver").fill(baslik)
    m.get_by_label("Öneri hangi bölüme?").select_option(label=random.choice(["Sevkiyat", "Toplama", "Depolama", "Mal Kabul"]))
    m.get_by_label("İyileştirme alanı").select_option(label=random.choice(["Verimlilik", "İş güvenliği", "Ergonomi"]))
    m.get_by_label("Şu anda ne oluyor?").fill(random.choice(SORUN))
    m.get_by_role("button", name="Devam et").click()
    gorunur(sayfa, "Sence nasıl daha iyi olur?")
    m.get_by_label("Çözüm önerin").fill(random.choice(COZUM))
    m.get_by_role("button", name="Devam et").click()
    gorunur(sayfa, "Göndermeye hazır mı?")
    m.get_by_role("button", name="Öneriyi gönder").click()
    # Gönderilince uygulama öneri listesine geçer ve yeni önerinin ayrıntısını açar: kullanıcı önerisini orada görür.
    sayfa.locator(".drawer h2:visible").filter(has_text=baslik).first.wait_for()


def bekleyenler(sayfa):
    # Ön değerlendirici yalnız kendi işini görür: bekleyen bir öneriyi açar, okur, kapatır.
    menu(sayfa, "İşlerim")
    gorunur(sayfa, "Senden bekleyenler")
    is_ = sayfa.locator(".list-panel").get_by_text("Ön değerlendirme yap").locator("visible=true")
    if is_.count():
        is_.first.click()
        sayfa.locator(".drawer h2:visible").first.wait_for()
        kapat(sayfa)


def gecmisim(sayfa):
    menu(sayfa, "Öneriler")
    # Değerlendirdiği öneriler listesinden çıkar (30 Aralık 2026 kararı): burada yalnız kendi önerileri vardır.
    gorunur(sayfa, "Önerilerim")


def raporlar(sayfa):
    menu(sayfa, "Raporlar")
    gorunur(sayfa, "Hazır tablolar")


ADIMLAR = {
    "calisan": [("merkez", merkez), ("oneri_ver", oneri_ver), ("oneriler", oneriler)],
    "ondeg": [("bekleyenler", bekleyenler), ("oneriler", gecmisim)],
    "mudur": [("oneriler", oneriler), ("raporlar", raporlar)],
}
