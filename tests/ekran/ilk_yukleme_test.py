#!/usr/bin/env python3
"""İlk veri alınamazsa hata ve "Tekrar dene" menüye basınca kaybolmaz (30 Aralık 2026).
Gece yük testi: bağlantı açılışta kopunca iletinin üstüne menüye basmak onu siliyor, ekran "Veriler yükleniyor…"da kalıyordu.
Kullanım: python3 tests/ekran/ilk_yukleme_test.py http://127.0.0.1:8799 (vitrin kipinde açık uygulama)"""
import sys

from playwright.sync_api import expect, sync_playwright

ADRES = sys.argv[1].rstrip("/")
with sync_playwright() as p:
    t = p.chromium.launch()
    b = t.new_context(locale="tr-TR", viewport={"width": 1280, "height": 860})
    s = b.new_page()
    s.route("**/olcum.ysfdurak.com/**", lambda r: r.abort())
    s.goto(ADRES + "/")
    s.wait_for_load_state("networkidle")
    s.evaluate("() => fetch('/api/auth', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({action:'showcase', username:'calisan'})})")
    kopuk = lambda r: r.abort("internetdisconnected")
    s.route("**/api/state*", kopuk)
    s.goto(ADRES + "/")
    tekrar = s.locator(".loading").get_by_role("button", name="Tekrar dene")
    expect(tekrar).to_be_visible(timeout=20_000)
    s.locator(".sidebar nav button", has_text="Öneriler").first.click()
    expect(tekrar, "menüye basınca hata iletisi kayboldu").to_be_visible(timeout=3_000)
    tekrar.click()
    expect(tekrar, "bağlantı hâlâ yokken yeniden deneme sessiz kaldı").to_be_visible(timeout=10_000)
    s.unroute("**/api/state*", kopuk)
    tekrar.click()
    expect(s.get_by_text("Tüm öneriler").locator("visible=true").first).to_be_visible(timeout=20_000)
    t.close()
print("İlk yükleme hatası menüye basınca da görünüyor; bağlantı gelince seçilen ekran açılıyor.")
