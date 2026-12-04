# Durum

Bu tablo projenin şu anki gerçek durumudur; ayrıntı `docs/` altındaki proje rehberindedir.
Her sürümde ya da doğrulamada güncellenir; `tools/durum-kontrol.mjs` CI'da tutarlılığını denetler (şablon: ysfdurak.com/sablonlar/durum).

| Alan | Değer |
|---|---|
| **Sürüm** | 1.0.2 |
| **Son doğrulama** | 2026-12-04 · Yayın yeri Cloudflare DNS kaydından doğrulandı (ivme: Worker, proxy açık); önceki: 2026-12-01 GH-001…038 gözden geçirmesi, CI yeşil |
| **Test** | `scripts/test.sh` + kurulum duman testi |
| **Demo** | https://ivme.ysfdurak.com/ |
| **Yayın** | Demo: Cloudflare Workers + D1 (`ivme` TR, `ivme-en` EN); `main`'e birleşince Workers Builds ile kendiliğinden yayın. Kurum kurulumu: Docker Compose + HTTPS ters vekil, kurulum kiti GitHub Releases |
| **Bilinen sınır** | Gerçek kurumda pilot yok; ödül kuralları örnek. |
| **Sonraki adım** | 1000 eş zamanlı kullanıcı yük testi; kurum kurulumunda tek paket (MCP ayarla) kararı. |

Commit bilgisi bilerek bu tabloda yok: belge kendi commit'ini yazamaz; doğrulanan commit, CI çalıştırmasının özetinde görünür.
