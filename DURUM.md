# Durum

Bu tablo projenin şu anki gerçek durumudur; ayrıntı `docs/` altındaki proje rehberindedir.
Her sürümde ya da doğrulamada güncellenir; `tools/durum-kontrol.mjs` CI'da tutarlılığını denetler (şablon: ysfdurak.com/sablonlar/durum).

| Alan | Değer |
|---|---|
| **Sürüm** | 1.2.0 |
| **Son doğrulama** | 2026-12-05 · 1.0.3 dalı (boş başlangıç, e-posta ayarı, Microsoft 365'ten kişi) main ile birleştirilip 1.2.0 oldu; CI yeşil |
| **Test** | `scripts/test.sh` + kurulum duman testi |
| **Demo** | https://ivme.ysfdurak.com/ |
| **Yayın** | Demo: Cloudflare Workers + D1 (`ivme` TR, `ivme-en` EN); `main`'e birleşince Workers Builds ile kendiliğinden yayın. Kurum kurulumu: Docker Compose + HTTPS ters vekil, kurulum kiti GitHub Releases |
| **Bilinen sınır** | Gerçek kurumda pilot yok; ödül kuralları örnek. |
| **Sonraki adım** | `v1.1.0` ve `v1.2.0` Release'leri (Actions → Sürüm paketi); 1000 eş zamanlı kullanıcı yük testi (planda). |

Commit bilgisi bilerek bu tabloda yok: belge kendi commit'ini yazamaz; doğrulanan commit, CI çalıştırmasının özetinde görünür.
