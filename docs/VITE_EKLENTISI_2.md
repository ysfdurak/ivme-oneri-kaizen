# Vite eklentisi 2'ye geçiş planı · Vite plugin v2 migration plan

Durum (14 Aralık 2026): **bekleniyor.** `@cloudflare/vite-plugin` 1.x'te kalınıyor; dependabot ana sürüm PR'ı açmıyor
(`.github/dependabot.yml` → `ignore`). Küçük ve yama güncellemeleri gelmeye devam eder.

## 2.x neyi değiştiriyor

| | 1.x (bugün) | 2.x |
|---|---|---|
| Worker ayarı | `wrangler.jsonc` | `cloudflare.config.ts` (TypeScript) |
| Yayın | `wrangler deploy` | `cf deploy` |
| Derleme çıktısı | `dist/` | her zaman `.cloudflare/output` |
| Ortam seçimi | `CLOUDFLARE_ENV=kurum` | `--mode kurum` |
| Vite | 6+ | 7+ |

Wrangler 2.x çıktısını yayınlayamaz ve çalıştıramaz.
Kaynak: https://developers.cloudflare.com/workers/vite-plugin/v2-beta/ ve https://developers.cloudflare.com/cf/wrangler/migrate/

## Bu depoda neyi bozar

- **Kurum kurulum kiti:** `kurulum/Dockerfile` kurum derlemesini `CLOUDFLARE_ENV=kurum` ile yapıyor; `kurulum/baslat.sh`
  çıktıyı `wrangler dev --config dist/server/wrangler.json` ile çalıştırıyor. 2.x'te ikisi de değişmeli.
- **Canlı yayın (Workers Builds):** yayın komutu `cf deploy` olur. Cloudflare belgeleri (Aralık 2026) Workers Builds'in
  2.x'i destekleyip desteklemediğini yazmıyor; sayfa adresi "v2-beta".
- **Gece işleri:** yük testi, kurulum kiti, görsel fark işleri derleme çıktısının yerini (`dist/`) varsayıyor.

## Geçiş sırası (başlama koşulu: 2.x kararlı + Workers Builds desteği belgede)

1. **Deneme dalı:** `npx cf migrate --bundler vite --dry-run` → değişecek dosyalar. Sonra geçiş; `env` blokları
   (`kurum`, `onizleme`) `--mode` olur. Yerelde `npm test` ve `npm run build`.
2. **Kurum kabı:** `wrangler dev` yerine 2.x çıktısını çalıştıran yol seçilir (`cf dev`, `vite preview` ya da workerd).
   Kabul: kurulum kiti duman testi, yedek al/geri yükle, gece yük testi kurum kaydı aynı sonuçları verir.
3. **Önizleme ortamında yayın:** Workers Builds komutu `cf deploy --mode onizleme`; D1 göçleri, R2, gizli değerler doğrulanır.
4. **Canlı:** önce Aday Atölyesi, bir hafta izleme, sonra İvme (vinext'in 2.x uyumu ayrıca denetlenir).
5. **Geri dönüş:** geçiş tek PR; sorun çıkarsa geri alınır, 1.x'e dönülür.

Tahmini emek: Aday yarım gün, İvme bir gün; belirleyici olan 2. adım (kurum kabı).

## İzleme

Haftalık güncellik radarı 2.x'in kararlı sürümünü ve Workers Builds desteğini izler. Koşul sağlanınca
`.github/dependabot.yml`'deki `ignore` satırları silinir ve 1. adımla başlanır.
