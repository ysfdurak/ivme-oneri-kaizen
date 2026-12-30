// Sorgu bütçesi: yük senaryosunun (tests/yuk/senaryo.py: merkez, öneriler, öneri ver, bekleyenler, raporlar; hepsi durum
// okuma, yenileme ve komutla) çağırdığı uçların SQL sayısı veriden bağımsızdır ve tests/sorgu-butcesi.json'daki bütçeyi aşmaz.
// Şablon: ysfdurak.com/sablonlar/sorgu-butcesi (kopya: tests/sorgu-butcesi.mjs).
//
// Neden (25 Aralık 2026): Zimmet'te satır başına sorgu PR testlerinden geçip gece 1000 kullanıcıda p95'i 11 → 433 ms yaptı.
// Sorgu sayısı gürültüsüzdür ve PR'da sayılabilir. D1 öteki entegrasyon testlerindeki gibi node:sqlite ile taklit edilir;
// iki veritabanı: örnek veri (12 öneri) ve önerileri ile geçmişi 5 katı. Sayı büyürse ya da bütçeyi aşarsa kırmızı.
// Bütçeyi güncellemek: SORGU_BUTCESI_YAZ=1 bash scripts/test.sh (ya da derlemeden sonra node tests/sorgu-butcesi.integration.cjs)
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const Module = require('node:module');

const SEMA = fs.readFileSync('drizzle/0000_high_proudstar.sql', 'utf8');
// Etkin veritabanı ölçülen ortama göre değişir. Uygulamanın kendi kurduğu tablo ve sütunlar (CREATE … IF NOT EXISTS, ALTER
// TABLE; modül başına bir kez) sonradan açılan veritabanına da aynı sırayla kurulur.
let aktif = null;
const kurulan = [];
const sql = (q) => { if (/^\s*(CREATE|ALTER) /i.test(q) && !kurulan.includes(q)) kurulan.push(q); return aktif.prepare(q); };
// Gidiş geliş: birlikte (batch ya da aynı anda) giden sorgular bir kez beklenir. Bulutta her biri ağ gecikmesi ekler; kullanıcının
// beklediği süreyi sorgu sayısından çok bu belirler (30 Aralık 2026: bir yorum ~20 kez sırayla bekliyordu).
const gidis = { n: 0, acik: 0, liste: [] };
async function gidisGelis(ad, is) {
  if (!gidis.acik++) { gidis.n++; gidis.liste.push(ad); }
  try { await new Promise((ok) => setImmediate(() => setImmediate(ok))); return is(); } finally { gidis.acik--; }
}
const db = {
  prepare(q) {
    const calis = (p) => (/^\s*(SELECT|WITH)\b/i.test(q) ? { results: sql(q).all(...p), meta: { changes: 0 } } : { results: [], meta: { changes: Number(sql(q).run(...p).changes) } });
    return {
      q, params: [], bind(...p) { this.params = p; return this; }, calis() { return calis(this.params); },
      first() { return gidisGelis(q, () => sql(q).get(...this.params) || null); },
      all() { return gidisGelis(q, () => ({ results: sql(q).all(...this.params) })); },
      run() { return gidisGelis(q, () => calis(this.params)); },
    };
  },
  batch(st) { return gidisGelis('TOPLU ' + st.map((x) => x.q).join(' ; '), () => { aktif.exec('BEGIN'); try { const r = st.map((x) => x.calis()); aktif.exec('COMMIT'); return r; } catch (e) { aktif.exec('ROLLBACK'); throw e; } }); },
};
const asil = Module._load;
Module._load = function (name, parent, ...rest) { if (name === 'cloudflare:workers') return { env: { DB: db } }; return asil.call(this, name, parent, ...rest); };
const B = '/tmp/kaizen-server-tests/';
const auth = require(B + 'app/api/auth/route.js'), state = require(B + 'app/api/state/route.js'), command = require(B + 'app/api/command/route.js');
const origin = 'https://kaizen.test';

function istemci(o) {
  let cookie = '';
  return async (route, body, q = '') => {
    aktif = o.sqlite;
    const request = new Request(origin + '/api/' + route + q, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'Content-Type': 'application/json', Origin: origin } : {}), ...(cookie ? { Cookie: cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const r = await ({ auth, state, command })[route][body ? 'POST' : 'GET'](request);
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const veri = await r.json();
    // Bozuk istek sıfır sorguyla "geçmesin"
    assert.ok(r.status < 300, `${route}${q}: ${r.status} ${JSON.stringify(veri).slice(0, 200)}`);
    return veri;
  };
}

async function kur(buyuk) {
  const o = { sqlite: new DatabaseSync(':memory:') };
  o.sqlite.exec(SEMA);
  for (const q of kurulan) try { o.sqlite.exec(q); } catch { /* sütun zaten var */ }
  o.req = istemci(o);
  await o.req('auth');
  await o.req('auth', { username: 'admin', password: 'Kaizen123!' });
  await o.req('auth', { action: 'password', oldPassword: 'Kaizen123!', password: 'YeniSifre-2026' });
  let s = await o.req('state');
  if (buyuk) {
    // Her öneriye 4 kopya (KZ-2026-0001 → KZ-2026-1001 …; JSON'daki kimlik de) ve geçmişe 4 kat satır
    for (let k = 1; k <= 4; k++) {
      o.sqlite.exec(`INSERT INTO ws_proposal (ws, id, ord, rev, data) SELECT ws, substr(id, 1, 8) || printf('%04d', CAST(substr(id, 9) AS INTEGER) + ${k * 1000}),
        ord + ${k * 10000}, rev, json_set(data, '$.id', substr(id, 1, 8) || printf('%04d', CAST(substr(id, 9) AS INTEGER) + ${k * 1000})) FROM ws_proposal WHERE CAST(substr(id, 9) AS INTEGER) < 1000`);
      o.sqlite.exec(`INSERT INTO ws_audit (ws, seq, rev, data) SELECT ws, seq + ${k * 100000}, rev, data FROM ws_audit WHERE seq < 100000`);
    }
    o.sqlite.exec("UPDATE workspace SET version = version + 1 WHERE id = 'main'");
    s = await o.req('state');
    assert.ok(s.state.proposals.length >= 60, String(s.state.proposals.length));
  }
  o.version = s.version;
  o.uv = s.uv;
  o.oneri = s.state.proposals[0].id;
  o.operasyon = s.state.operations?.[0] ?? 'Mal Kabul';
  return o;
}

const UCLAR = {
  'GET /api/auth': (o) => o.req('auth'),
  // Açılış (bütün durum), 30 sn'lik yenileme (değişiklik yok), yazdıktan sonraki kısmi yenileme
  'GET /api/state': (o) => o.req('state'),
  'GET /api/state?v (yenileme)': (o) => o.req('state', null, `?v=${o.version}&uv=${o.uv}`),
  'POST /api/command create': async (o) => { const r = await o.req('command', { action: 'create', version: o.version, title: 'Rampa 3 forklift bekleme süresi', problem: 'Forkliftler rampa önünde sıra bekliyor, her yüklemede birkaç dakika kayıp oluyor.', solution: 'Bekleme şeridi ve çağrı ışığı koyalım.', operation: o.operasyon }); o.yeni = r.version; },
  'GET /api/state?v (kısmi)': (o) => o.req('state', null, `?v=${o.version}&uv=${o.uv}`),
  // Ekranın yaptığı: işlem yanıtı yeni durumu birlikte getirir (yenile).
  'POST /api/command comment (ekran)': async (o) => { const r = await o.req('command', { action: 'comment', id: o.oneri, text: 'Ölçümü tekrarladık.', version: o.yeni, yenile: `v=${o.yeni}&uv=${o.uv}` }); assert.ok(r.durum?.delta); o.yeni = r.version; },
  'POST /api/command comment': (o) => o.req('command', { action: 'comment', id: o.oneri, text: 'Rampa 3 için ölçüm yaptık, ortalama 4 dakika.', version: o.yeni }),
};

// Uç → en çok gidiş geliş (ölçülen sayı; artarsa ekran bulutta yavaşlar). Yazdırmak için: GIDIS_YAZ=1
const GIDIS_BUTCESI = { 'GET /api/auth': 2, 'GET /api/state': 6, 'GET /api/state?v (yenileme)': 1, 'POST /api/command create': 6, 'GET /api/state?v (kısmi)': 7, 'POST /api/command comment (ekran)': 6, 'POST /api/command comment': 5 };
const gidisOlcum = {};
for (const [ad, fn] of Object.entries(UCLAR))
  UCLAR[ad] = async (o) => { gidis.n = 0; gidis.liste = []; const r = await fn(o); gidisOlcum[ad] = gidis.n; if (process.env.GIDIS_YAZ) console.log(ad, gidis.n, process.env.GIDIS_YAZ === '2' ? '\n   ' + gidis.liste.map((x) => x.replace(/\s+/g, ' ').slice(0, 110)).join('\n   ') : ''); return r; };

(async () => {
  const { sorguSayaci, nodeSqliteSay, butceDenetle, butceOku } = await import('./sorgu-butcesi.mjs');
  const sayac = sorguSayaci();
  await nodeSqliteSay(sayac);
  try {
    const { olcum, hatalar } = await butceDenetle({ sayac, kur, uclar: UCLAR, butce: butceOku(require.resolve('./sorgu-butcesi.json')) });
    assert.equal(olcum.length, Object.keys(UCLAR).length);
    assert.deepEqual(hatalar, []);
    for (const [ad, n] of Object.entries(gidisOlcum)) assert.ok(n <= GIDIS_BUTCESI[ad], `${ad}: veritabanına ${n} kez sırayla gidildi, bütçe ${GIDIS_BUTCESI[ad]}. Birlikte okunabilenleri toplu oku (lib/store.ts).`);
    console.log(`Sorgu bütçesi: ${olcum.length} uç iki veri büyüklüğünde bütçede, sayı veriyle büyümüyor.`);
  } finally { sayac.kaldir(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
