// İvme yük testi (k6): canlı demodaki gerçek ziyaretçi gibi davranan sanal kullanıcılar.
// Çalıştırma (ortak yük testi bunu kendisi yapar: ysfdurak.com/sablonlar/kurum-paketi/yuk/ortak):
//   k6 run -e HEDEF=http://127.0.0.1:8787 -e KISI=100 -e ARTIS=60s -e SURE=120s tools/yuk-testi/senaryo.js
// Sunucu: kurulum/Dockerfile, --build-arg YUK_TESTI=1 (canlı demonun vitrin ayarları; yayın imajı kurum ayarlıdır).
//
// Canlı demo Cloudflare Workers'ta çalışır; orada sunucu ölçeklenir, darboğaz tek D1 veritabanıdır. Bu test aynı
// kodu kurum kurulumundaki gibi tek konteynerde (workerd + yerel SQLite) çalıştırır: şirket kendi sunucusuna
// kurduğunda bin çalışanın aynı anda girdiği an (vardiya başı, öneri kampanyası duyurusu) bu.
//
// Bir ziyaretçinin oturumu (alan gözüyle; depoda çalışan, ön değerlendirici, bölüm sorumlusu, müdür):
//   rol düğmesiyle girer → öneri listesini okur → çalışan öneri yazar (2-4 dk düşünerek) → sekme açıkken arayüz
//   gibi 30 sn'de bir değişiklik sorar (/api/state?v=) → bir kısmı yalnız okur (müdür, İK).
// Ziyaretçi alanı sınırları (lib/vitrin.ts): günde 1500 alan (IVME_DEMO_GUNLUK_ALAN), IP başına saatte 20. Sınıra takılan 503 "çok yoğun"
// bilerek konmuş bir iş kuralıdır, hata değil "dolu" sayacına yazılır. Her sanal kullanıcı ayrı IP'den gelir
// (cf-connecting-ip), çünkü gerçekte her ziyaretçi ayrı IP'dir.
import http from "k6/http";
import { sleep, check } from "k6";
import { Counter } from "k6/metrics";

const HEDEF = __ENV.HEDEF || "http://127.0.0.1:8787";
const KISI = Number(__ENV.KISI || 5);
const ARTIS = __ENV.ARTIS || "60s";
const SURE = __ENV.SURE || "120s";
// Kurum kipi: tohumun açtığı hesap sayısı ve ortak şifre (yalnız test kabı; tools/yuk-kurum-tohum.mjs)
const KURUM_KISI = Number(__ENV.KURUM_KISI || 1000);
const KURUM_PAROLA = __ENV.YUK_KURUM_PAROLA || "yuk-kurum-parola-2026";
let KURUM = __ENV.KURUM === "1";

export const options = {
  scenarios: {
    ziyaret: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: ARTIS, target: KISI },
        { duration: SURE, target: KISI },
        { duration: "30s", target: 0 },
      ],
      gracefulRampDown: "30s",
    },
  },
  thresholds: {
    "http_req_duration{islem:giris}": ["p(95)<1500"],
    "http_req_duration{islem:durum}": ["p(95)<1000"],
    "http_req_duration{islem:oneri}": ["p(95)<1500"],
    hata: ["count<1"],
  },
  summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "p(99)", "max"],
};

const hata = new Counter("hata"); // 5xx, zaman aşımı ya da beklenmeyen ret
const cakisma = new Counter("cakisma"); // 409: arada başka değişiklik (arayüz yeniden okuyup bir kez dener)
const dolu = new Counter("dolu"); // 503 "çok yoğun": ziyaretçi alanı sınırı (iş kuralı)
const bekle = (a, b) => sleep(a + Math.random() * (b - a));

// Rol karışımı: önerilerin çoğunu sahadaki çalışan yazar; değerlendirenler azdır.
const ROLLER = [
  ["calisan", 70],
  ["on.lojistik", 8],
  ["op.lojistik", 10],
  ["mudur.lojistik", 7],
  ["ik", 3],
  ["admin", 2],
];
const rolSec = () => {
  let r = Math.random() * 100;
  for (const [ad, pay] of ROLLER) {
    if ((r -= pay) < 0) return ad;
  }
  return "calisan";
};

let cerez = "";
let surum = 0;
let ip = "";
let bolumler = []; // öneri formundaki bölüm listesi: örnek veride geçen bölümler (arayüz de oradan doldurur)

function istek(yontem, yol, govde, islem) {
  const basliklar = {
    "cf-connecting-ip": ip,
    ...(cerez ? { Cookie: cerez } : {}),
  };
  if (govde) {
    basliklar["Content-Type"] = "application/json";
    basliklar.Origin = HEDEF;
  }
  const r = http.request(
    yontem,
    HEDEF + yol,
    govde ? JSON.stringify(govde) : null,
    { headers: basliklar, tags: { islem }, timeout: "30s" },
  );
  for (const [ad, liste] of Object.entries(r.cookies || {})) {
    if (!liste.length) continue;
    const yeni = `${ad}=${liste[0].value}`;
    cerez = cerez
      .split("; ")
      .filter((c) => c && !c.startsWith(ad + "="))
      .concat(yeni)
      .join("; ");
  }
  if (r.status >= 500 && r.status !== 503) hata.add(1, { islem });
  if (r.status === 0) hata.add(1, { islem, neden: "zaman-asimi" });
  return r;
}

let uvIz = "";
function durum(ilk) {
  const r = istek(
    "GET",
    // Tarayıcı gibi: elindeki sürümü (v) ve kullanıcı listesinin izini (uv) gönderir.
    "/api/state" + (ilk || !surum ? "" : "?v=" + surum + (uvIz ? "&uv=" + uvIz : "")),
    null,
    "durum",
  );
  if (r.status === 200) {
    try {
      const b = r.json();
      if (typeof b.version === "number") surum = b.version;
      if (b.uv) uvIz = b.uv;
      const ops = ((b.state && b.state.proposals) || b.proposals || [])
        .map((x) => x.operation)
        .filter(Boolean);
      if (ops.length) bolumler = [...new Set(ops)];
    } catch {
      /* 204/boş */
    }
  } else if (r.status !== 204 && r.status !== 304 && !(r.status === 401 && KURUM))
    hata.add(1, { islem: "durum", kod: String(r.status) });
  return r.status;
}

export default function () {
  // Kurum kipinde çalışan vardiya başında bir kez girer, oturum 12 saat sürer: her ziyarette (sekmeyi yeniden açma)
  // sayfa ve tam durum yeniden yüklenir ama şifreyle giriş tekrarlanmaz. Önceki senaryo bin kişiyi her 2 dakikada bir
  // yeniden şifreyle sokuyordu; şifre özeti (PBKDF2) tek iş parçacıklı workerd'de kuyruğu büyütüyordu (14 Aralık 2026).
  // Vitrinde her ziyaret yeni ziyaretçidir (yeni alan), orada her seferinde girilir.
  const oturumVar = KURUM && cerez;
  // Vitrinde her tur yeni oturumdur ama aynı ziyaretçi (aynı tarayıcı): ziyaretçi alanı çerezi (ivme_alan, 12 saat)
  // kalır, rol düğmesi aynı alanı yeniden açar. Eskiden bütün çerezler silindiği için her tur yeni alan açılıyor, bin
  // sanal kişi günlük alan sınırını dakikalar içinde doldurup gece ajanı dahil herkese "çok yoğun" (503) gösteriyordu
  // (9-13 Aralık 2026 gece testleri: 18 902 ret, ajan 0 geçen deneme).
  if (!oturumVar)
    cerez = cerez
      .split("; ")
      .filter((c) => c.startsWith("ivme_alan="))
      .join("; ");
  uvIz = "";
  surum = 0;
  if (!oturumVar) ip = `10.${(__VU >> 8) & 255}.${__VU & 255}.${1 + (__ITER % 250)}`;
  const rol = rolSec();
  istek("GET", "/", null, "sayfa");
  if (oturumVar) {
    if (durum(true) === 401) {
      cerez = "";
      return;
    }
    bekle(5, 15);
    return gezin(rol);
  }
  let g = KURUM
    ? null
    : istek("POST", "/api/auth", { action: "showcase", username: rol }, "giris");
  // Kurum kipi (şirket kurulumu, vitrin kapalı): rol düğmesi yok, vitrin girişi 403 döner. Sanal kullanıcı
  // tools/yuk-kurum-tohum.mjs'in açtığı hesapla (yk0001…) şifreyle girer; hepsi AYNI çalışma alanına yazar.
  if (!g || g.status === 403) {
    KURUM = true;
    g = istek(
      "POST",
      "/api/auth",
      { username: "yk" + String(1 + ((__VU - 1) % KURUM_KISI)).padStart(4, "0"), password: KURUM_PAROLA },
      "giris",
    );
  }
  if (g.status === 503) {
    dolu.add(1);
    bekle(20, 40);
    return;
  }
  if (!check(g, { "giriş 200": (r) => r.status === 200 })) {
    hata.add(1, { islem: "giris", kod: String(g.status) });
    bekle(5, 10);
    return;
  }
  durum(true);
  bekle(5, 15); // listeyi okur
  gezin(rol);
}

function gezin(rol) {
  const tur = rol === "calisan" ? 3 : 4;
  for (let i = 0; i < tur; i++) {
    if (rol === "calisan" && i === 0) {
      bekle(30, 60); // formu doldurur (gerçekte 2-4 dk; test süresine sığsın diye kısaltıldı)
      const govde = {
        action: "create",
        version: surum,
        title: `Yük testi önerisi ${__VU}-${__ITER}`,
        problem: "Rampa önünde palet bekliyor, forklift dönüşü uzuyor.",
        solution: "Bekleme alanını zemin çizgisiyle ikiye ayıralım.",
        operation: bolumler[__VU % bolumler.length] || "Bakım",
      };
      let r = istek("POST", "/api/command", govde, "oneri");
      if (r.status === 409) {
        cakisma.add(1);
        durum(true);
        govde.version = surum;
        r = istek("POST", "/api/command", govde, "oneri");
      }
      if (r.status !== 200 && r.status !== 409)
        hata.add(1, { islem: "oneri", kod: String(r.status) });
    }
    bekle(25, 35); // sekme açık: arayüz 30 sn'de bir değişiklik sorar (app/uygulama.tsx)
    durum(false);
  }
}
