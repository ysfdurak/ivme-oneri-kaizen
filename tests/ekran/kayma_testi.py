#!/usr/bin/env python3
"""Açılış hızı (LCP) ve düzen kayması (CLS): telefonda, yavaş ağda ve yavaş işlemcide ölçülür; yerelde hızlı açılışta görünmez.
Gece ölçümünün bütçesi LCP 4000 ms, CLS 0,25 (ysfdurak.com istemci-performans.yml). Burada sıkıştırma ve CDN yok, ağ
yavaşlatması kaba; sınırlar pay bırakır: telefonda LCP 2500 ms, CLS 0,1.
20 Aralık 2026: giriş ekranı HTML'de yoktu ("İvme açılıyor…"), ~340 KB betik ve /api/auth yanıtından sonra çiziliyordu;
canlıda LCP 4736 ms, bu testte 2,8–3,7 sn. 21 Aralık 2026: İngilizce giriş ekranı da HTML'de hazır (sayfa isteğin diliyle
çizilir, lib/sayfa-dili.ts); önceden 3,5–3,7 sn. Uygulama vitrin kipinde açık olmalı (CI: pnpm start).
Kullanım: python3 tests/ekran/kayma_testi.py http://127.0.0.1:8799"""
import sys
from playwright.sync_api import sync_playwright

CLS_SINIR, LCP_SINIR = 0.1, 2500
DINLE = """window.__k = []; window.__l = [];
new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__k.push({ v: e.value,
  n: (e.sources || []).map(s => (s.node && (s.node.id || s.node.className || s.node.nodeName)) + ' ' + Math.round(s.previousRect.y) + '→' + Math.round(s.currentRect.y)) }) })
  .observe({ type: 'layout-shift', buffered: true });
new PerformanceObserver(l => { for (const e of l.getEntries()) window.__l.push({ t: e.startTime, el: e.element && (e.element.className || e.element.nodeName) }) })
  .observe({ type: 'largest-contentful-paint', buffered: true });"""
DIS = "**/olcum.ysfdurak.com/**"  # ortak ölçüm servisi testte çağrılmaz

adres, hata = sys.argv[1].rstrip("/"), 0
with sync_playwright() as p:
    t = p.chromium.launch()
    # 1) Giriş ekranı iki dilde de betiksiz görünür ve o dildedir: ilk ekran betiği ve API yanıtını beklemez
    for dil, baslik in [("tr", "Bir rol seç"), ("en", "Pick a role")]:
        b = t.new_context(java_script_enabled=False)
        b.add_cookies([{"name": "ivme_lang", "value": dil, "url": adres}])
        s = b.new_page()
        s.goto(adres + "/")
        h2 = s.locator(".showcase-login h2")
        if not h2.is_visible() or s.locator(".showcase-roles button").count() < 3:
            print(f"Giriş ekranı HTML'de yok ({dil}): ilk ekran betik ve /api/auth yanıtını bekliyor")
            hata += 1
        elif baslik not in h2.inner_text():
            print(f"Hazır giriş ekranı yanlış dilde ({dil}): {h2.inner_text()!r}")
            hata += 1
        b.close()
    # 2) Yavaş ağda telefon (iki dil) ve masaüstü: kayma ve ilk boyama; hidrasyon hatası yok
    for en, boy, dil in [(412, 823, "tr"), (412, 823, "en"), (1280, 900, "tr")]:
        b = t.new_context(viewport={"width": en, "height": boy}, is_mobile=en < 500, has_touch=en < 500)
        b.add_cookies([{"name": "ivme_lang", "value": dil, "url": adres}])
        s = b.new_page()
        s.route(DIS, lambda r: r.abort())
        hatalar = []
        s.on("console", lambda m: m.type == "error" and "olcum" not in m.text and "Failed to load resource" not in m.text and hatalar.append(m.text[:200]))
        s.on("pageerror", lambda e: hatalar.append(str(e)[:200]))
        s.add_init_script(DINLE)
        c = b.new_cdp_session(s)
        c.send("Network.enable")
        c.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 1600 * 128, "uploadThroughput": 96000})
        c.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        s.goto(adres + "/", timeout=90_000)
        s.wait_for_load_state("networkidle", timeout=90_000)
        s.wait_for_timeout(1500)
        k, l = s.evaluate("window.__k"), s.evaluate("window.__l")
        toplam = sum(x["v"] for x in k)
        lcp = l[-1] if l else {"t": 0, "el": "?"}
        kotu_cls, kotu_lcp = toplam > CLS_SINIR, en < 500 and lcp["t"] > LCP_SINIR
        hata += kotu_cls + kotu_lcp + bool(hatalar)
        print(f"{en} px {dil}: CLS {toplam:.3f}, LCP {lcp['t']:.0f} ms ({lcp['el']})"
              + (f" CLS SINIRI AŞILDI: {max(k, key=lambda x: x['v'])['n']}" if kotu_cls else "")
              + (" LCP SINIRI AŞILDI" if kotu_lcp else "")
              + (f" SAYFA HATASI: {hatalar}" if hatalar else ""))
        b.close()
    # 3) Hazır giriş ekranından rolle giriş çalışır (hidrasyondan sonra düğmeler bağlı)
    b = t.new_context(viewport={"width": 412, "height": 823}, is_mobile=True, has_touch=True)
    s = b.new_page()
    s.route(DIS, lambda r: r.abort())
    s.goto(adres + "/")
    s.locator(".showcase-roles button").first.click()
    try:
        s.wait_for_selector(".login-wrap", state="detached", timeout=30_000)
    except Exception:
        print("Hazır giriş ekranında rol düğmesi çalışmadı")
        hata += 1
    b.close()
    # 3b) Betik gelmeden basılan rol kaybolmaz: betikler tutulur, basılır, bırakılır; ikinci basış gerekmeden girilir
    b = t.new_context(viewport={"width": 412, "height": 823}, is_mobile=True, has_touch=True)
    s, tutulan = b.new_page(), []
    s.route(DIS, lambda r: r.abort())
    s.route("**/*.js", lambda r: tutulan.append(r))
    s.goto(adres + "/", wait_until="commit")
    s.locator(".showcase-roles button").nth(1).click()
    s.wait_for_timeout(500)
    s.unroute("**/*.js")
    for r in tutulan:
        r.continue_()
    try:
        s.wait_for_selector(".login-wrap", state="detached", timeout=30_000)
    except Exception:
        print(f"Betik gelmeden basılan rol düğmesi kayboldu ({len(tutulan)} betik tutuldu)")
        hata += 1
    b.close()
    # 4) IVM-06: 1280 pikselde öneri listesi yana kaymadan "kimde kaldı"yı gösterir; telefonda Durum panosunda sayılar süzgeçten önce
    for dil in ("tr", "en"):
        b = t.new_context(viewport={"width": 1280, "height": 900})
        b.add_cookies([{"name": "ivme_lang", "value": dil, "url": adres}])
        s = b.new_page()
        girisler = []
        s.on("response", lambda r: girisler.append((r.status, r.request.method, "" if r.ok else r.text()[:200])) if "/api/auth" in r.url else None)
        s.route(DIS, lambda r: r.abort())
        s.goto(adres + "/")
        s.locator(".showcase-roles button").nth(4).click()  # müdür: en geniş liste (seçme kutusu da var)
        try:
            s.wait_for_selector(".login-wrap", state="detached", timeout=30_000)
        except Exception:
            print(f"Rol düğmesine basıldı, giriş olmadı ({dil}). Giriş yanıtları: {girisler}. Ekranda: {s.locator('.login-wrap').inner_text()[:400]!r}")
            hata += 1
            b.close()
            continue
        s.locator("[data-ekran=list]").first.click()
        s.wait_for_selector(".proposals-table .status-owner", timeout=30_000)
        en, kap = s.evaluate("() => { const k = document.querySelector('.desktop-proposals'); return [k.scrollWidth, k.clientWidth]; }")
        if en > kap + 1:
            print(f"Öneri listesi 1280 pikselde yana kayıyor ({dil}): {en} > {kap}")
            hata += 1
        s.evaluate("() => document.querySelector('[data-ekran=dashboard]').click()")
        s.set_viewport_size({"width": 390, "height": 844})
        s.wait_for_selector(".dash-kpis")
        ust = s.locator(".dash-kpis").bounding_box()["y"]
        if s.locator(".dash-filters").is_visible() or ust > 500:
            print(f"Telefonda Durum panosu süzgeçle açılıyor ({dil}): sayılar {ust:.0f} pikselde")
            hata += 1
        s.locator(".dash-filter-toggle").click()
        if not s.locator(".dash-filters").is_visible():
            print("Süzgeç düğmesi açmıyor")
            hata += 1
        b.close()
    t.close()
sys.exit(1 if hata else 0)
