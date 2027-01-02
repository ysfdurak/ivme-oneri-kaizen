#!/usr/bin/env bash
# Süreç ve API testlerini çalıştırır.
set -e
cd "$(dirname "$0")/.."
# Yazılıp buraya eklenmeyen test hiç koşmaz (24 Aralık 2026: tests/tek-oneri.test.ts böyle kalmıştı).
for f in tests/*.test.ts tests/*.integration.cjs; do
  grep -qF " $f" scripts/test.sh || { echo "HATA: $f scripts/test.sh içinde yok, koşmuyor."; exit 1; }
done
TSX=$(ls node_modules/.pnpm/tsx@*/node_modules/tsx/dist/cli.mjs | head -1)
node "$TSX" tests/workflow.test.ts
node "$TSX" tests/csv.test.ts
node "$TSX" tests/ortak-ice-aktarma.test.ts
node "$TSX" tests/yuk-imaji.test.ts
node "$TSX" tests/yuk-senaryo.test.ts
node "$TSX" tests/hata-metni.test.ts
node "$TSX" tests/improvements.test.ts
node "$TSX" tests/dashboard.test.ts
node "$TSX" tests/round3.test.ts
node "$TSX" tests/round5.test.ts
node "$TSX" tests/benzer-oneri.test.ts
node "$TSX" tests/round6.test.ts
node "$TSX" tests/dort-goz.test.ts
node "$TSX" tests/mcp.test.ts
node "$TSX" tests/round8.test.ts
node "$TSX" tests/round9.test.ts
node "$TSX" tests/round10.test.ts
node "$TSX" tests/round11.test.ts
node "$TSX" tests/round12.test.ts
node "$TSX" tests/vitrin.test.ts
node "$TSX" tests/i18n.test.ts
node "$TSX" tests/ingilizce-turu.test.ts
node "$TSX" tests/round14.test.ts
node "$TSX" tests/round15.test.ts
node "$TSX" tests/audit.test.ts
node "$TSX" tests/round16.test.ts
node "$TSX" tests/eposta-kalibi.test.ts
node "$TSX" tests/anonimlik.test.ts
node "$TSX" tests/puanlama-izi.test.ts
node "$TSX" tests/ek-tur-aksiyon.test.ts
node "$TSX" tests/saha-kurallari.test.ts
node "$TSX" tests/delta.test.ts
node "$TSX" tests/yontem-uygunlugu.test.ts
node "$TSX" tests/yontem-kararlari.test.ts
node "$TSX" tests/kor-test-on-kontrol.test.ts
node "$TSX" tests/kor-test-saha.test.ts
node "$TSX" tests/evren.test.ts
node "$TSX" tests/kararlar-19-aralik.test.ts
node "$TSX" tests/kararlar-29-aralik.test.ts
node "$TSX" tests/tutar.test.ts
node "$TSX" tests/xlsx.test.ts
node "$TSX" tests/pasif-uyari.test.ts
node "$TSX" tests/kazanc-kontrolu.test.ts
node "$TSX" tests/uzun-metin.test.ts
node "$TSX" tests/eposta.test.ts
node "$TSX" tests/tek-oneri.test.ts
node "$TSX" tests/geri-cek.test.ts
node "$TSX" tests/rapor-yetkisi.test.ts
node "$TSX" tests/istek.test.ts
node "$TSX" tests/sirada.test.ts
node "$TSX" tests/tr-gunu.test.ts
node "$TSX" tests/saat-dilimi.test.ts
node "$TSX" tests/kural-sinirlari.test.ts
node "$TSX" tests/siradaki-ocak.test.ts
rm -rf /tmp/kaizen-server-tests
node_modules/.bin/tsc --ignoreConfig --ignoreDeprecations 6.0 lib/*.ts app/api/*/route.ts --outDir /tmp/kaizen-server-tests --module commonjs --target es2022 --moduleResolution node --skipLibCheck --esModuleInterop --types @cloudflare/workers-types,node >/dev/null || true
cp lib/*.mjs /tmp/kaizen-server-tests/lib/ && mkdir -p /tmp/kaizen-server-tests/lib/vitrin /tmp/kaizen-server-tests/lib/i18n && cp lib/vitrin/*.json /tmp/kaizen-server-tests/lib/vitrin/ && mkdir -p /tmp/kaizen-server-tests/lib/vitrin/en && cp lib/vitrin/en/*.json /tmp/kaizen-server-tests/lib/vitrin/en/ && cp lib/i18n/*.json /tmp/kaizen-server-tests/lib/i18n/
node tests/server.integration.cjs
node tests/improvements.integration.cjs
node tests/round5.integration.cjs
node tests/round6.integration.cjs
node tests/mcp.integration.cjs
node tests/round12.integration.cjs
node tests/round13.integration.cjs
node tests/vitrin.integration.cjs
node tests/olcum.integration.cjs
node tests/kurulum.integration.cjs
node tests/kurum-ilk.integration.cjs
node tests/satir-depolama.integration.cjs
node tests/odul-satirlari.integration.cjs
node tests/buyuk-veri.integration.cjs
node tests/kor-test-acil.integration.cjs
node tests/pasif-oturum.integration.cjs
node tests/giris-siniri.integration.cjs
node tests/oturum-dizin.integration.cjs
node tests/sorgu-butcesi.integration.cjs
node tests/arkada.integration.cjs
node tests/kullanici-iki-sekme.integration.cjs
node tests/hesap-degisti.integration.cjs
node tests/bos-istek.integration.cjs
node tests/iptal-geri-al.integration.cjs
