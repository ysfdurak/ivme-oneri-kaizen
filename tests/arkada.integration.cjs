// E-posta gönderimi yanıtı bekletmez ve aynı e-posta iki kez gitmez (30 Aralık 2026).
// Cloudflare'deki waitUntil taklit edilir; webhook sağlayıcısı test bırakana kadar yanıt vermez.
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const Module = require('node:module');
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(fs.readFileSync('drizzle/0000_high_proudstar.sql', 'utf8'));
const calis = (q, p) => (/^\s*(SELECT|WITH)\b/i.test(q) ? { results: sqlite.prepare(q).all(...p) } : { results: [], meta: { changes: Number(sqlite.prepare(q).run(...p).changes) } });
const DB = {
  prepare: (q) => ({ p: [], bind(...p) { this.p = p; return this; }, calis() { return calis(q, this.p); }, async first() { return sqlite.prepare(q).get(...this.p) || null; }, async all() { return calis(q, this.p); }, async run() { return calis(q, this.p); } }),
  async batch(st) { sqlite.exec('BEGIN'); try { const r = st.map((x) => x.calis()); sqlite.exec('COMMIT'); return r; } catch (e) { sqlite.exec('ROLLBACK'); throw e; } },
};
const arka = [];
const cf = { env: { DB, EMAIL_PROVIDER: 'webhook', EMAIL_WEBHOOK_URL: 'https://posta.test/gonder' }, waitUntil: (p) => arka.push(p) };
const asil = Module._load;
Module._load = function (ad, ...r) { return ad === 'cloudflare:workers' ? cf : asil.call(this, ad, ...r); };
const giden = [];
let birak;
const kapi = new Promise((ok) => (birak = ok));
globalThis.fetch = async (_u, o) => { giden.push(JSON.parse(o.body)); await kapi; return new Response('{}'); };
const B = '/tmp/kaizen-server-tests/';
const uc = { auth: require(B + 'app/api/auth/route.js'), state: require(B + 'app/api/state/route.js'), command: require(B + 'app/api/command/route.js') };
let cookie = '';
async function req(ad, body, q = '') {
  const r = await uc[ad][body ? 'POST' : 'GET'](new Request('https://kaizen.test/api/' + ad + q, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'Content-Type': 'application/json', Origin: 'https://kaizen.test' } : {}), ...(cookie ? { Cookie: cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }));
  if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
  const v = await r.json();
  assert.ok(r.status < 300, `${ad}: ${r.status} ${JSON.stringify(v).slice(0, 200)}`);
  return v;
}
const sureli = (p, ne) => Promise.race([p, new Promise((_, ret) => setTimeout(() => ret(Error(ne)), 3000).unref())]);
(async () => {
  await req('auth');
  await req('auth', { username: 'admin', password: 'Kaizen123!' });
  await req('auth', { action: 'password', oldPassword: 'Kaizen123!', password: 'YeniSifre-2026' });
  await req('state');
  sqlite.exec("UPDATE users SET email=id||'@ornek.com'");
  // Bugünün günlük işi yapılmış sayılır: yalnız işlemin e-postaları sayılsın.
  await Promise.all(arka.splice(0));
  const s = await req('state');
  const v = await sureli(req('command', { action: 'create', version: s.version, title: 'Rampa 3 bekleme süresi', problem: 'Forkliftler rampa önünde sıra bekliyor.', solution: 'Çağrı ışığı koyalım.', operation: s.state.operations[0] }), 'İşlem yanıtı e-posta gönderimini bekledi');
  const kuyruk = sqlite.prepare("SELECT COUNT(*) AS n FROM outbox WHERE status IN ('pending','retry')").get().n;
  assert.ok(kuyruk > 0, 'e-posta yanıttan önce kuyruğa yazılmalı');
  // İlk gönderim sürerken gelen yenilemeler aynı satırları yeniden göndermez.
  await sureli(req('state', null, `?v=${v.version}&uv=${s.uv}`), 'yenileme gönderimi bekledi');
  await sureli(req('state'), 'açılış gönderimi bekledi');
  birak();
  while (arka.length) await Promise.all(arka.splice(0));
  await req('state');
  while (arka.length) await Promise.all(arka.splice(0));
  const anahtar = giden.map((x) => x.to + '|' + x.subject);
  assert.equal(new Set(anahtar).size, anahtar.length, 'aynı e-posta iki kez gitti: ' + anahtar.join(', '));
  assert.ok(giden.length >= kuyruk, `kuyrukta ${kuyruk}, giden ${giden.length}`);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM outbox WHERE status IN ('pending','retry')").get().n, 0);
  console.log(`Arka plan gönderimi: yanıt ${kuyruk} e-postayı beklemedi, her e-posta bir kez gitti.`);
})().catch((e) => { console.error(e); process.exitCode = 1; });
