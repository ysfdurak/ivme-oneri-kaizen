// Kurum kipi yük testi tohumu (Aralık 2026): şirket kurulumunu bin çalışanlı bir kurum gibi hazırlar.
// YALNIZ test kabında çalışır (YUK_KURUM_TOHUM=1 ister); gerçek kurulumda çalıştırmayın: hesap ve bölüm ekler.
//
// Neden: gece ortak yük testi İvme'yi vitrin derlemesiyle ölçüyordu; her sanal kullanıcı kendi ziyaretçi alanını
// açıyordu. Kurumda tek çalışma alanı var ve bin kişi AYNI kayda yazıyor (sürüm çakışması, 409). O durum ölçülmüyordu.
//
// Ne yapar (uygulamanın kendi uçlarıyla, veritabanına doğrudan dokunmadan):
//   1. İlk yönetici (admin, IVME_ILK_SIFRE) girer, zorunlu şifre değişikliğini YUK_KURUM_PAROLA ile yapar.
//   2. Bölümler eklenir (öneri formundaki "Bölüm" listesi).
//   3. KISI kullanıcı içe aktarılır (yk0001…; %85 çalışan, gerisi ön değerlendirici, bölüm sorumlusu, müdür).
//   4. Her kullanıcı geçici şifresiyle girip şifresini YUK_KURUM_PAROLA yapar (ilk giriş akışı).
// k6 senaryosu (tools/yuk-testi/senaryo.js) kurum kipini kendisi anlar: vitrin girişi reddedilince bu hesaplarla girer.
//
//   YUK_KURUM_TOHUM=1 IVME_ILK_SIFRE=… YUK_KURUM_PAROLA=… [HEDEF=http://127.0.0.1:8787] [KISI=1000] node tools/yuk-kurum-tohum.mjs
const HEDEF = process.env.HEDEF || `http://127.0.0.1:${process.env.PORT || 8787}`;
const KISI = Number(process.env.KISI || 1000);
const PAROLA = process.env.YUK_KURUM_PAROLA || '';
const ILK = process.env.IVME_ILK_SIFRE || '';
if (process.env.YUK_KURUM_TOHUM !== '1') { console.error('YUK_KURUM_TOHUM=1 gerekli (yalnız test kabı).'); process.exit(2); }
if (PAROLA.length < 12 || ILK.length < 12) { console.error('IVME_ILK_SIFRE ve YUK_KURUM_PAROLA en az 12 karakter olmalı.'); process.exit(2); }

const BOLUMLER = ['Mal Kabul', 'Depolama', 'Toplama', 'Paketleme', 'Sevkiyat', 'Bakım', 'İade'];
const kullaniciAdi = (i) => 'yk' + String(i).padStart(4, '0');

async function istek(yol, govde, cerez) {
  for (let deneme = 0; deneme < 5; deneme++) {
    const r = await fetch(HEDEF + yol, {
      method: govde ? 'POST' : 'GET',
      headers: { ...(govde ? { 'content-type': 'application/json', origin: HEDEF } : {}), ...(cerez ? { cookie: cerez } : {}) },
      body: govde ? JSON.stringify(govde) : undefined,
    });
    if (r.status === 409 || r.status === 503) { await new Promise((ok) => setTimeout(ok, 300 * (deneme + 1))); continue; }
    const c = (r.headers.getSetCookie?.() || []).map((x) => x.split(';')[0]).join('; ');
    const j = await r.json().catch(() => ({}));
    return { durum: r.status, j, cerez: c || cerez };
  }
  throw new Error(`${yol}: çok yoğun (409/503)`);
}

async function gir(ad, sifre) {
  const r = await istek('/api/auth', { username: ad, password: sifre });
  if (r.durum !== 200) throw new Error(`${ad} giremedi (${r.durum}): ${r.j.error || ''}`);
  return r;
}
async function sifreDegis(oturum, eski) {
  const r = await istek('/api/auth', { action: 'password', oldPassword: eski, password: PAROLA }, oturum.cerez);
  if (r.durum !== 200) throw new Error(`şifre değişmedi (${r.durum}): ${r.j.error || ''}`);
  return r;
}
async function komut(cerez, govde) {
  for (let d = 0; d < 5; d++) {
    const s = await istek('/api/state', null, cerez);
    const r = await istek('/api/command', { ...govde, version: s.j.version }, cerez);
    if (r.durum === 200) return r.j;
    if (r.durum !== 409) throw new Error(`${govde.action}: ${r.durum} ${r.j.error || ''}`);
  }
  throw new Error(`${govde.action}: sürüm çakışması sürdü`);
}

const bas = Date.now();
// 1. Yönetici
let admin;
try { admin = await gir('admin', PAROLA); }          // tohum ikinci kez çalışıyorsa şifre zaten değişti
catch { admin = await sifreDegis(await gir('admin', ILK), ILK); }

// 2. Bölümler
const durum = (await istek('/api/state', null, admin.cerez)).j.state || {};
for (const b of BOLUMLER) if (!(durum.operations || []).includes(b)) await komut(admin.cerez, { action: 'operation', operation: b });

// 3. Kullanıcılar
const roller = (i) => (i % 20 === 0 ? 'Müdür' : i % 10 === 0 ? 'Bölüm sorumlusu' : i % 7 === 0 ? 'Ön değerlendirici' : 'Çalışan');
const satirlar = Array.from({ length: KISI }, (_, k) => {
  const i = k + 1, b = BOLUMLER[i % BOLUMLER.length];
  return { username: kullaniciAdi(i), name: `Yük Kişi ${i}`, department: b, directorate: 'Lojistik Müdürlüğü', role: roller(i) };
});
const ice = await istek('/api/command', { action: 'importUsers', rows: satirlar, addDepts: true }, admin.cerez);
if (ice.durum !== 200) throw new Error(`importUsers ${ice.durum}: ${JSON.stringify(ice.j).slice(0, 300)}`);
const yeni = ice.j.created || [];

// 4. İlk giriş: geçici şifre → YUK_KURUM_PAROLA (8 eşzamanlı; şifre özeti işlemciyi yorar)
let i = 0, tamam = 0;
async function isci() {
  while (i < yeni.length) {
    const k = yeni[i++];
    await sifreDegis(await gir(k.username, k.password), k.password);
    tamam++;
  }
}
await Promise.all(Array.from({ length: 8 }, isci));
console.log(`Kurum tohumu: ${BOLUMLER.length} bölüm, ${yeni.length} yeni hesap (${tamam} ilk giriş), ${((Date.now() - bas) / 1000).toFixed(0)} sn`);
