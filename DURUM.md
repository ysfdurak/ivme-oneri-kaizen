# Durum

Bu tablo projenin şu anki gerçek durumudur; ayrıntı `docs/` altındaki proje rehberindedir.
Her sürümde ya da doğrulamada güncellenir; `tools/durum-kontrol.mjs` CI'da tutarlılığını denetler (şablon: ysfdurak.com/sablonlar/durum).

| Alan | Değer |
|---|---|
| **Sürüm** | 2.0.0 |
| **Son doğrulama** | 2026-12-15 · kurum kurulumunda "Geri bildirim ver" (ağ isteği yok; IVME_GERI_BILDIRIM_ADRES / =kapali): scripts/test.sh, kurum derlemesi ve kurulum/baslat.sh ile yerel wrangler'da gerçek Chromium (TR/EN, masaüstü ve telefon, kurum adresi, kapalı; dış istek ve sayfa hatası yok) · önceki: 2026-12-10 · 2.0.0 satır bazlı depolama: scripts/test.sh (yeni satir-depolama ve delta testleri dahil), tip denetimi, derleme ve yerel wrangler/D1 eşzamanlılık denemesi geçti |
| **Test** | `scripts/test.sh` + kurulum duman testi |
| **Demo** | https://ivme.ysfdurak.com/ |
| **Yayın** | Demo: Cloudflare Workers + D1 (`ivme` TR, `ivme-en` EN); `main`'e birleşince Workers Builds ile kendiliğinden yayın. Kurum kurulumu: Docker Compose + HTTPS ters vekil, kurulum kiti GitHub Releases |
| **Bilinen sınır** | Gerçek kurumda pilot yok; ödül kuralları örnek. |
| **Sonraki adım** | ivme-kurum gece yük testinin 2.0.0 sonucu (docs/YUK_TESTI.md); sonra `v2.0.0` Release'i (Actions → Sürüm paketi); 15 Aralık Next.js güvenlik yaması (16.5.x) çıkınca yükseltme. |

Commit bilgisi bilerek bu tabloda yok: belge kendi commit'ini yazamaz; doğrulanan commit, CI çalıştırmasının özetinde görünür.
