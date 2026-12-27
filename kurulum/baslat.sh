#!/bin/sh
# İvme konteyner başlatıcısı (kurulum/Dockerfile). Kendi sunucusunda çalıştırma: kurulum/KURULUM.md → Yol B.
# 1) İzin verilen ortam değişkenlerini (kurulum/.env) Worker ayarı olarak tek dosyaya yazar (yalnız bu süreç okur).
# 2) Uygulamayı Cloudflare'in açık kaynak çalışma zamanı workerd ile (wrangler, yerel kip) başlatır.
#    Veritabanı (D1 = SQLite) /veri klasöründe durur; yedek: kurulum/yedek.sh.
# 3) NOTIFY_CRON_SECRET tanımlıysa günlük e-posta işlerini her sabah 07:05'te (IVME_SAAT_DILIMI, varsayılan Türkiye) tetikler.
set -eu
UYGULAMA="${UYGULAMA_DIZINI:-/uygulama}"
VERI="${VERI_DIZINI:-/veri}"
AYAR="${AYAR_DOSYASI:-/tmp/ivme-ayar.env}"
PORT="${PORT:-8787}"

if [ "${#IVME_ILK_SIFRE}" -lt 12 ] 2>/dev/null; then
  echo "HATA: IVME_ILK_SIFRE en az 12 karakter olmalı (kurulum/.env). İlk yönetici bu şifreyle girer, sonra değiştirir." >&2
  exit 1
fi

if ! node -e 'new Intl.DateTimeFormat("en-US", { timeZone: (process.env.IVME_SAAT_DILIMI || "").trim() || "Europe/Istanbul" })' 2>/dev/null; then
  echo "HATA: IVME_SAAT_DILIMI tanınmadı: $IVME_SAAT_DILIMI. Kıta/Şehir biçiminde yazın, ör. Europe/London (kurulum/.env)." >&2
  exit 1
fi

umask 077
: > "$AYAR"
# Yalnız bu adlar Worker'a geçer; konteynerin diğer ortam değişkenleri (PATH, HOSTNAME…) geçmez.
for ad in IVME_ILK_SIFRE IVME_LANG IVME_SAAT_DILIMI IVME_EDITION APP_URL EMAIL_PROVIDER \
  GRAPH_TENANT_ID GRAPH_CLIENT_ID GRAPH_CLIENT_SECRET GRAPH_SENDER \
  EMAIL_WEBHOOK_URL EMAIL_WEBHOOK_SECRET NOTIFY_CRON_SECRET \
  IVME_BILDIRIM_URL IVME_SURUM_URL IVME_GERI_BILDIRIM_ADRES IVME_GERI_BILDIRIM; do
  eval "deger=\${$ad-__YOK__}"
  [ "$deger" = "__YOK__" ] && continue
  # Satır sonları atılır; "$" işareti kaçışlanır (wrangler .env dosyasında $AD biçimini değişken sanıp açar).
  deger=$(printf '%s' "$deger" | tr -d '\r\n' | sed 's/\$/\\$/g')
  # .env biçimi (dotenv): tek tırnak içi olduğu gibi okunur. Değerde tek tırnak varsa çift tırnak kullanılır;
  # ikisi birden varsa (dotenv bunu kaçışlayamaz) kurulum durur.
  case "$deger" in
    *"'"*)
      case "$deger" in *'"'*|*'\'*) echo "HATA: $ad değerinde tek ve çift tırnak (ya da ters bölü) birlikte olamaz." >&2; exit 1 ;; esac
      printf '%s="%s"\n' "$ad" "$deger" >> "$AYAR" ;;
    *) printf "%s='%s'\n" "$ad" "$deger" >> "$AYAR" ;;
  esac
done

if [ -n "${NOTIFY_CRON_SECRET:-}" ]; then
  # Basit günlük tetikleyici: her 10 dakikada saate bakar, 07:05-07:14 (kurulumun saat dilimi) arasında bir kez çağırır.
  node -e '
    const s = process.env.NOTIFY_CRON_SECRET, port = process.env.PORT || "8787";
    const bicim = new Intl.DateTimeFormat("sv-SE", { timeZone: (process.env.IVME_SAAT_DILIMI || "").trim() || "Europe/Istanbul", dateStyle: "short", timeStyle: "short" });
    let son = "";
    setInterval(async () => {
      const [gun, saat] = bicim.format(new Date()).split(" ");
      if (saat.slice(0, 2) !== "07" || saat.slice(3) < "05" || son === gun) return;
      son = gun;
      try { const r = await fetch(`http://127.0.0.1:${port}/api/notify`, { method: "POST", headers: { "Content-Type": "application/json", "X-Ivme-Cron": s }, body: JSON.stringify({ action: "run" }) }); console.log("Günlük işler:", r.status); }
      catch (e) { console.error("Günlük işler çalışmadı:", e.message); }
    }, 10 * 60e3);
  ' &
fi

cd "$UYGULAMA"
# Çalışma zamanının kendiliğinden dışarıya bağlanmaması ve geliştirme araçlarının kapalı olması için:
#  X_LOCAL_EXPLORER=false          yerel veritabanı gezgini (/cdn-cgi/local/explorer) kapalı: veriye arka kapı olmaz
#  X_LOCAL_OBSERVABILITY=false     yerel gözlem paneli kapalı
#  WRANGLER_SEND_METRICS=false     wrangler kullanım istatistiği gönderilmez
#  CLOUDFLARE_CF_FETCH_ENABLED=false  workers.cloudflare.com/cf.json indirilmez (istek "cf" bilgisi yer tutucu olur)
#  npm_config_registry=…127.0.0.1  wrangler'ın açılıştaki "yeni wrangler sürümü var mı" sorusu dışarı çıkmadan düşer
# Doğrulama: tests/kurulum-disari.sh (kurulum/KURULUM.md → "Dışarıya bağlantı").
export X_LOCAL_EXPLORER=false X_LOCAL_OBSERVABILITY=false WRANGLER_SEND_METRICS=false \
  CLOUDFLARE_CF_FETCH_ENABLED=false npm_config_registry=http://127.0.0.1:9/
exec node ./node_modules/wrangler/bin/wrangler.js dev \
  --config dist/server/wrangler.json --local --persist-to "$VERI" \
  --ip 0.0.0.0 --port "$PORT" --inspector-port 0 \
  --env-file "$AYAR" --show-interactive-dev-session=false --log-level "${LOG_DUZEYI:-info}"
