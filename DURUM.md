# Durum

Bu tablo projenin şu anki gerçek durumudur; ayrıntı `docs/` altındaki proje rehberindedir.
Her sürümde ya da doğrulamada güncellenir; `tools/durum-kontrol.mjs` CI'da tutarlılığını denetler (şablon: ysfdurak.com/sablonlar/durum).

| Alan | Değer |
|---|---|
| **Sürüm** | 1.0.3 |
| **Son doğrulama** | 2026-12-02 · 1.0.3 dalı main ile birleştirildi (TypeScript 6, anonimlik ve ödül izi dahil); `scripts/test.sh` yerelde geçti |
| **Test** | `scripts/test.sh` + kurulum duman testi |
| **Demo** | https://ivme.ysfdurak.com/ |
| **Yayın** | VPS, Docker Compose + Caddy (ters vekil); elle `docker compose up -d`; kurulum kiti GitHub Releases |
| **Bilinen sınır** | Gerçek kurumda pilot yok; ödül kuralları örnek. |
| **Sonraki adım** | 1.0.3 Release'ini yayımla (Actions → Sürüm paketi), sonra ysfdurak.com sürüm listesi (#118) ve VPS'e son sürüm. |

Commit bilgisi bilerek bu tabloda yok: belge kendi commit'ini yazamaz; doğrulanan commit, CI çalıştırmasının özetinde görünür.
