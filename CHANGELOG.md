# Sürüm notları · Changelog

Sürüm numarası `ANA.ARA.YAMA` biçimindedir: yama yalnız düzeltme, ara yeni özellik, ana veri ya da kurulum biçiminde uyumsuz değişiklik demektir. Her sürüm GitHub Releases'te kurulum paketleriyle yayınlanır; yükseltme adımları [kurulum/KURULUM.md](kurulum/KURULUM.md) → "Güncelleme" bölümündedir.

Versions follow `MAJOR.MINOR.PATCH`. Every version is published on GitHub Releases with install packages; upgrade steps are in [kurulum/KURULUM.md](kurulum/KURULUM.md) → "Updating".

## [1.0.1] - 2026-11-28

### Düzeltildi
- Kaynak paketleri artık yalnız kaynak kodu içeriyor. 1.0.0'da sürüm iş akışının çıktı klasörü (Docker imaj arşivi dahil) yanlışlıkla kaynak zip'ine girmişti (285 MB ve 571 MB). Uygulama ve Docker imajı 1.0.0 ile aynı.
- Sürüm paketi GitHub Actions sayfasından elle de çalıştırılabiliyor (Run workflow).

### Fixed (English)
- Source packages now contain only source code (1.0.0's zips accidentally included the release output folder). The app and Docker image are unchanged; the release workflow can also be started manually from GitHub Actions.

## [1.0.0] - 2026-11-28

İlk kuruma hazır sürüm. Kasım 2026'ya kadarki bütün geliştirme turları (öneri akışı, değerlendirme, aksiyon, kazanç, puan, ödül, raporlar, Excel aktarımı, MCP katmanı, Türkçe/İngilizce arayüz, güvenlik taramaları) bu sürümün içindedir; tur tur ayrıntı: [docs/IYILESTIRME_NOTLARI.md](docs/IYILESTIRME_NOTLARI.md).

### Eklendi
- **Kurulum kiti** (`kurulum/`): Cloudflare hesabına kurulum (`CLOUDFLARE_ENV=kurum`), kendi sunucusunda Docker ile kurulum, internetsiz kurulum paketi, örnek `.env` ve Caddy ayarı, yedek alma ve geri yükleme betiği, Türkçe/İngilizce kurulum rehberi.
- **Kurum kurulumu boş başlar:** örnek öneri yok, yönetici adı "Sistem Yöneticisi", örnek kişiler girişe kapalı.
- **Tanımlar → Kurulum ve sürüm:** kurulu sürüm, isteğe bağlı kurulum bildirimi (yönetici onaylarsa bir kez) ve varsayılan kapalı yeni sürüm kontrolü.
- **Sürüm paketleri:** her `v*` etiketinde kaynak paketleri (süreç ve yapay zekâ sürümü), Docker imajı (ghcr.io), internetsiz imaj arşivi ve SHA256 özetleri otomatik yayınlanır.

### Added (English)
- Installation kit, empty first start for organisations, optional one-time installation notice and an off-by-default version check, automated release packages (source, Docker image, offline image archive, SHA256 checksums).
