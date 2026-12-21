# İvme · kendi sunucusunda çalıştırma imajı (kurulum/KURULUM.md → Yol B).
# Derleme kökten yapılır:  docker build -f kurulum/Dockerfile -t ivme .
# Hazır imaj: ghcr.io/ysfdurak/ivme-oneri-kaizen:<sürüm>  (her sürümde GitHub Actions üretir: .github/workflows/surum.yml)
#
# Çalışma zamanı: Cloudflare'in açık kaynak Workers çalışma zamanı workerd, wrangler'ın yerel kipiyle.
# Veritabanı D1 (SQLite) /veri biriminde durur. Ayrıntı ve sınırlar: KURULUM.md → "Nasıl çalışır".

FROM node:26.15.1-bookworm-slim AS derleme
WORKDIR /kaynak
ENV CI=true
# Node 25'ten beri corepack Node ile gelmiyor; sürümü sabit kuruluyor.
RUN npm install -g corepack@0.36.0 && corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile
COPY . .
# Kurum ayarlarıyla derlenir: vitrin, demo, ölçüm ve gece sıfırlaması kapalı (wrangler.jsonc → env.kurum).
# YUK_TESTI=1 yalnız ortak yük testinde (ysfdurak.com/sablonlar/kurum-paketi/yuk/ortak) verilir: canlı demonun
# ayarlarıyla (vitrin, ziyaretçi alanı) derler ki bin ziyaretçinin demo akışı ölçülebilsin. Yayın imajı
# (.github/workflows/surum.yml) bu değeri vermez; kurum denetimi o zaman zorunludur.
ARG YUK_TESTI=0
RUN if [ "$YUK_TESTI" = 1 ]; then npm run build; else CLOUDFLARE_ENV=kurum npm run build \
 && node -e "const w=require('./dist/server/wrangler.json');if(w.vars.IVME_VITRIN!=='0'||w.vars.IVME_DEMO!=='0'||w.vars.OLCUM_URL)throw Error('kurum ayarı değil')"; fi

FROM node:26.15.1-bookworm-slim
LABEL org.opencontainers.image.title="İvme · Öneri ve Kaizen Merkezi" \
      org.opencontainers.image.source="https://github.com/ysfdurak/ivme-oneri-kaizen" \
      org.opencontainers.image.licenses="LicenseRef-PolyForm-Shield-1.0.0" \
      org.opencontainers.image.documentation="https://github.com/ysfdurak/ivme-oneri-kaizen/blob/main/kurulum/KURULUM.md"
# ca-certificates: e-posta (Microsoft Graph, webhook) ve isteğe bağlı bildirim için HTTPS doğrulaması. Başka paket yok.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /uygulama
COPY --from=derleme /kaynak/node_modules ./node_modules
COPY --from=derleme /kaynak/dist ./dist
COPY --from=derleme /kaynak/package.json /kaynak/LICENSE.md /kaynak/UCUNCU-TARAF.md /kaynak/CHANGELOG.md ./
COPY kurulum/baslat.sh kurulum/yedek.mjs ./kurulum/
RUN mkdir -p /veri /uygulama/dist/server/.wrangler \
 && chown -R node:node /veri /uygulama/dist/server/.wrangler \
 && chmod 0755 kurulum/baslat.sh
USER node
ENV NODE_ENV=production VERI_DIZINI=/veri PORT=8787 AYAR_DOSYASI=/tmp/ivme-ayar.env UYGULAMA_DIZINI=/uygulama
VOLUME ["/veri"]
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8787/api/saglik').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/uygulama/kurulum/baslat.sh"]
