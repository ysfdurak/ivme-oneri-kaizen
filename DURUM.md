# Durum

Bu tablo projenin şu anki gerçek durumudur; ayrıntı `docs/` altındaki proje rehberindedir.
Her sürümde ya da doğrulamada güncellenir; `tools/durum-kontrol.mjs` CI'da tutarlılığını denetler (şablon: ysfdurak.com/sablonlar/durum).

| Alan | Değer |
|---|---|
| **Sürüm** | 2.2.0 |
| **Son doğrulama** | 2026-12-20 · açılış hızı: vitrinde giriş ekranı HTML'de hazır, yazı tipleri önceden isteniyor; Playwright (telefon, yavaş ağ) LCP 3,1 → 1,0–1,2 sn, yerel Lighthouse ≈4,2 → ≈3,4 sn; yeni `tests/ekran/kayma_testi.py` eski kodda kırmızı; scripts/test.sh, ekran testleri (14 denetim, 0 bulgu), lint (0 hata), tsc geçti · önceki: 2026-12-19 · kullanıcı kararları (giriş kilidi yerine artan bekleme + ağ sınırı, ortak öneren haberi ve "Ben yokum", yeni aksiyonda geçmiş hedef tarih yok, vitrinde Puanlama rolü): scripts/test.sh geçti (yeni tests/giris-siniri.integration.cjs ve tests/kararlar-19-aralik.test.ts, ikisi eski kodda kırmızı), i18n 0 eksik, yerel vitrinde Playwright ile TR/EN, 1280 ve 390 px · önceki: 2026-12-19 · Tur 2 kötü niyet testi: pasife alma oturumu ve MCP anahtarını siliyor; scripts/test.sh geçti (yeni tests/pasif-oturum.integration.cjs) · önceki: 2026-12-17 · 2.2.0 kullanıcı kararları (puan tablosu ve sınıflar, eski tablo etiketi, hızlı kaizen, kazanç dönemi şartı, iş günü, MCP ilk yıl kazancı): scripts/test.sh geçti (yeni tests/yontem-kararlari.test.ts, 11 bölüm eski kodda kırmızı), i18n 0 eksik, yerel önizlemede Playwright ile TR/EN, masaüstü ve 390 px, hoyrat girişler · önceki: 2026-12-17 · 2.1.0 saha kuralları: scripts/test.sh (yeni saha-kurallari testi), tip denetimi, derleme ve yerel demoda gerçek Chromium (390 ve 1280 px) geçti · önceki: 2026-12-17 · 2.0.3 ws ve semver güvenlik yamaları: scripts/test.sh geçti, pnpm audit temiz · önceki: 2026-12-17 · 2.0.2 giriş kilidi: scripts/test.sh geçti (yeni test eski kodda kırmızı) · önceki: 2026-12-15 · 2.0.1 Next.js 16.5.2 güvenlik yaması: scripts/test.sh, lint, tip denetimi ve derleme geçti · önceki: 2026-12-15 · kurum kurulumunda "Geri bildirim ver" (ağ isteği yok; IVME_GERI_BILDIRIM_ADRES / =kapali): scripts/test.sh, kurum derlemesi ve kurulum/baslat.sh ile yerel wrangler'da gerçek Chromium (TR/EN, masaüstü ve telefon, kurum adresi, kapalı; dış istek ve sayfa hatası yok) · önceki: 2026-12-10 · 2.0.0 satır bazlı depolama: scripts/test.sh (yeni satir-depolama ve delta testleri dahil), tip denetimi, derleme ve yerel wrangler/D1 eşzamanlılık denemesi geçti |
| **Test** | `scripts/test.sh` + kurulum duman testi · ekran: `tests/ekran/ekran_testleri.py`, `tests/ekran/kayma_testi.py` (CI, vitrin kipinde) |
| **Demo** | https://ivme.ysfdurak.com/ |
| **Yayın** | Demo: Cloudflare Workers + D1 (`ivme` TR, `ivme-en` EN); `main`'e birleşince Workers Builds ile kendiliğinden yayın. Kurum kurulumu: Docker Compose + HTTPS ters vekil, kurulum kiti GitHub Releases |
| **Bilinen sınır** | Gerçek kurumda pilot yok; ödül kuralları örnek. |
| **Sonraki adım** | ivme-kurum gece yük testinin 2.0.0 sonucu (docs/YUK_TESTI.md); gerçek kurum pilotu. |

Commit bilgisi bilerek bu tabloda yok: belge kendi commit'ini yazamaz; doğrulanan commit, CI çalıştırmasının özetinde görünür.
