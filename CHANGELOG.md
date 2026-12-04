# Sürüm notları · Changelog

Sürüm numarası `ANA.ARA.YAMA` biçimindedir: yama yalnız düzeltme, ara yeni özellik, ana veri ya da kurulum biçiminde uyumsuz değişiklik demektir. Her sürüm GitHub Releases'te kurulum paketleriyle yayınlanır; yükseltme adımları [kurulum/KURULUM.md](kurulum/KURULUM.md) → "Güncelleme" bölümündedir.

Versions follow `MAJOR.MINOR.PATCH`. Every version is published on GitHub Releases with install packages; upgrade steps are in [kurulum/KURULUM.md](kurulum/KURULUM.md) → "Updating".

## [1.1.0] - 2026-12-04

### Güncelleme notu
- Docker kurulumunda `.env` → `IVME_SURUM=1.1.0`, sonra `docker compose -f compose.yml pull && docker compose -f compose.yml up -d` (önce yedek: `kurulum/KURULUM.md` → 10. Güncelleme). Veri biçimi değişmedi.
- `.env`'de `IVME_EDITION=surec` yazıyorsa yapay zekâ bağlantısı kilitli kalır; yazmıyorsa Tanımlar'da MCP ayarı görünür ama **kapalı** başlar.

### Güvenlik
- **Anonimlik (denetim GH-009):** Anonim önerinin ödül kaydında alıcı artık yalnız ödül sorumlusuna (İK, ödeme için) ve önerenin kendisine görünür; sistem yöneticisi "Öneren (anonim)" görür (önceden görüyordu; KVKK bilgilendirmesi "yalnız İK" diyordu). Devir kayıtları yalnız yöneticiye gider ve önerenin sorumlu olduğu anonim öneri değişikliği istemci kopyasından çıkarılır ("X'in işleri devredildi" kaydı kimliği ele verirdi). `lib/model.ts → redactSideRecords`, test: `tests/anonimlik.test.ts` (öneri kopyası, ödül, devir, pano, rapor, tanınma).

### Eklendi
- **Ödül hesap izi (GH-010):** Ödül kaydı uygulanan kuralın o andaki kopyasını (eşikler, tür, değer, sıra, bölme) saklar; `rewardTraceOk` kaydı kendi kopyasından yeniden hesaplar. Test: `tests/puanlama-izi.test.ts` (örnek senaryo, yuvarlama sınırı, dondurulmuş kriterler, eşik sınırı, kuruş paylaştırma).

### Değişti
- **Tek paket:** Kurum kurulumu artık tek kaynak paketiyle (`ivme-<sürüm>-kaynak.zip`) gelir. Yapay zekâ (MCP) kodu pakette var, ama sistem yöneticisi Tanımlar'dan açana kadar kapalı. Ayrı "süreç" ve "yapay zekâ" paketleri kaldırıldı. Hiç açılamasın isteyen kurum için BT kilidi: `IVME_EDITION=surec`. Mevcut kurulumlarda `.env`'de `IVME_EDITION=surec` yazıyorsa davranış değişmez (kilit sürer); hiç yazmıyorsa Tanımlar'da MCP ayarı görünür ama kapalı başlar.

### Security / Added / Changed (English)
- Single package: one source archive; MCP code is included but off until an administrator enables it. `IVME_EDITION=surec` is an IT lock that keeps MCP permanently off.
- Reward recipients of anonymous proposals are visible only to HR and the submitter; transfer records go to admins only, without anonymous-proposal changes. Reward records keep a snapshot of the applied rule for audit.

## [1.0.2] - 2026-11-28

### Değişti
- Kurum kurulumu artık **yalnız yöneticiyle** başlıyor: örnek kişiler yok, bütün bölümlerin sorumlusu başta yönetici. Ad girilene kadar kurum adı yerine "İvme" görünür. (Yalnız yeni kurulumları etkiler; mevcut kurulumun verisine dokunmaz.)

### Eklendi
- **İlk kurulum** kontrol listesi: Tanımlar'ın başında 9 adım (kurum adı, kendi bilgin, kişiler, atama matrisi, müdürler, listeler, e-posta, duyuru, deneme önerisi). Çoğu adım veriden kendiliğinden işaretlenir. Çalışma merkezinde kısa hatırlatma.
- Ayrı rehber: `docs/ILK_KURULUM.md` (adımlar, kişi aktarma sütunları, önerinin yolculuğu, sık karşılaşılanlar).

### Changed / Added (English)
- Organisation installs now start with the administrator only (owner of every area). New 9-step first-time setup checklist in Definitions, a reminder on My workspace, and `docs/ILK_KURULUM.md`.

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
