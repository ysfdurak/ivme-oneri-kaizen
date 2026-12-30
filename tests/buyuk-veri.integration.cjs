// Büyük kurum yolu (27 Aralık 2026): açılışta açık işler ve son dönem gelir, eskiler sayfa sayfa; benzerler kelime dizininden
// bulunur. Bu test yeni yolun sonucunu, bütün önerileri okuyan yolun sonucuyla her rolde karşılaştırır: tek öneri, tek sayı bile
// ayrılırsa kırmızı. Eşikler ortam değişkeniyle küçültülür; veri tohumludur (TOHUM=… ile değişir).
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const Module = require('node:module');
const TOHUM = Number(process.env.TOHUM) || 20261227;
let sd = TOHUM % 2147483648 || 1;
const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648, int = (n) => Math.floor(rnd() * n), sec = (a) => a[int(a.length)];
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(fs.readFileSync('drizzle/0000_high_proudstar.sql', 'utf8'));
const env = {}, sqlLog = [], tumSql = [];
const db = { prepare(sql) { sqlLog.push(sql); tumSql.push(sql); return { params: [], bind(...p) { this.params = p; return this; }, async first() { return sqlite.prepare(sql).get(...this.params) || null; }, async all() { return { results: sqlite.prepare(sql).all(...this.params) }; }, async run() { if(/^\s*(SELECT|WITH)\b/i.test(sql))return{results:sqlite.prepare(sql).all(...this.params),meta:{changes:0}};const r = sqlite.prepare(sql).run(...this.params); return { meta: { changes: Number(r.changes) } }; } }; }, async batch(st) { sqlite.exec('BEGIN'); try { const r = []; for (const s of st) r.push(await s.run()); sqlite.exec('COMMIT'); return r; } catch (e) { sqlite.exec('ROLLBACK'); throw e; } } };
let sira = Promise.resolve(); const _batch = db.batch.bind(db); db.batch = (x) => { const p = sira.then(() => _batch(x)); sira = p.catch(() => {}); return p; };
env.DB = db;
const original = Module._load; Module._load = function (name, ...r) { return name === 'cloudflare:workers' ? { env } : original.call(this, name, ...r); };
const B = '/tmp/kaizen-server-tests/';
const R = Object.fromEntries(['auth', 'state', 'command', 'arsiv', 'similar', 'recognition'].map((k) => [k, require(B + `app/api/${k}/route.js`)]));
const store = require(B + 'lib/store.js'), A = require(B + 'lib/veri/arsiv.js'), D = require(B + 'lib/veri/benzer-dizin.js');
const M = require(B + 'lib/model.js'), S = require(B + 'lib/similar.js'), L = require(B + 'lib/liste.js'), RB = require(B + 'lib/report-builder.js');
const { migrateState } = require(B + 'lib/migrate.js'), { users: kisiler } = require(B + 'lib/server.js');
const origin = 'https://kaizen.test';
function client() { let cookie = ''; return async (route, body, q = '') => { const r = await R[route][body ? 'POST' : 'GET'](new Request(origin + '/api/' + route + q, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'Content-Type': 'application/json', Origin: origin } : {}), ...(cookie ? { Cookie: cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })); const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0]; return [r, await r.json()]; }; }
const buyuk = (a) => { env.IVME_ARSIV_ESIK = a ? '60' : '1000000'; env.IVME_ARSIV_PENCERE = '40'; env.IVME_DIZIN_ESIK = a ? '100' : '1000000'; };
const idler = (l) => l.map((p) => p.id).sort();
const N = 900;

(async () => {
  buyuk(false);
  // 1) Yükseltme: sütun, dizin ve eşleme olmadan yazılmış öneriler sonradan doldurulur. Önce uygulama kurulur, sonra eski sürümün
  //    şemasına dönülür (sütunsuz tablo), öneriler yazılır ve ilk istek geçişi yapar.
  const admin = client();
  await admin('auth'); await admin('auth', { username: 'admin', password: 'Kaizen123!' }); await admin('auth', { action: 'password', oldPassword: 'Kaizen123!', password: 'YeniSifre-2026' });
  const us = sqlite.prepare('SELECT * FROM users').all();
  sqlite.prepare("UPDATE users SET role='reward' WHERE id=?").run(us.find((u) => u.role === 'employee').id);
  // Direktör ve genel müdür kapsamı da denensin: aynı bölüm müdürlüğünü paylaşan iki yeni hesap.
  const mdr = us.find((u) => u.role === 'manager');
  const yeni = sqlite.prepare("INSERT INTO users (id,username,name,department,directorate,role,manager,password,must_change,active) VALUES (?,?,?,?,?,?,'',?,0,1)");
  yeni.run('dir1', 'dir1', 'Dilek Direktör', 'Yönetim', 'Tedarik Direktörlüğü', 'director', mdr.password);
  yeni.run('mud2', 'mud2', 'Başka Müdür', 'İdari', 'İdari Müdürlük', 'manager', mdr.password);
  for (let i = 0; i < 40; i++) yeni.run('c' + i, 'c' + i, `${sec(['Ayşe', 'İsmail', 'Çiğdem', 'Şükrü', 'Işıl'])} ${sec(['Yılmaz', 'Öztürk', 'Ünal', 'Güneş'])}`, sec(['Depo', 'Bakım']), sec([mdr.directorate, 'İdari Müdürlük', 'Üretim Müdürlüğü']), 'employee', mdr.password);
  const U = sqlite.prepare('SELECT * FROM users').all(), uid = () => sec(U).id;
  const ornek = sqlite.prepare("SELECT data FROM ws_proposal WHERE ws='main'").all().map((x) => JSON.parse(x.data));
  const bolumler = [...new Set(ornek.map((p) => p.operation))];
    sqlite.exec("DROP TABLE ws_proposal; DROP TABLE ws_kisi; DROP TABLE ws_liste; DROP TABLE ws_ayar; CREATE TABLE ws_proposal (ws TEXT NOT NULL, id TEXT NOT NULL, ord INTEGER NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (ws, id))");
  const ekle = sqlite.prepare("INSERT INTO ws_proposal (ws,id,ord,rev,data) VALUES (?,?,?,1,?)");
  const nesne = ['Akü', 'Raf', 'Palet', 'Etiket', 'Koli', 'Forklift', 'Işık', 'Konveyör', 'El terminali', 'Zemin çizgisi', 'İrsaliye', 'Streç', 'Rampa', 'Kapı', 'Vinç'];
  const dert = ['geç geliyor', 'kırılıyor', 'okunmuyor', 'karışıyor', 'eksik kalıyor', 'yanlış yere konuyor', 'çok bekletiyor', 'devriliyor'];
  const care = ['renkli işaret', 'kontrol listesi', 'sabit göz', 'günlük sayım', 'sensör', 'ek aydınlatma', 'ikinci tarayıcı', 'randevu düzeni', 'koruyucu bant'];
  const uret = (i, ws = 'main') => {
    const o = structuredClone(sec(ornek)), acik = i < 5 || rnd() < 0.12;
    o.id = `KZ-${2022 + int(5)}-${String(i + 1000).padStart(4, '0')}`;
    o.created = new Date(Date.parse('2022-01-03') + int(1800) * 864e5 + int(864e5)).toISOString();
    if (i < 5) o.created = '2026-12-20T08:00:00.000Z';
    else if (rnd() < 0.1) { o.legacyNo = 'ESKİ-' + i; o.created = o.created.slice(0, 10); }
    o.stageAt = new Date(Date.parse(o.created) + int(90) * 864e5).toISOString();
    o.status = acik ? sec(M.STAGES.slice(0, 7)) : sec(['Tamamlandı', 'Tamamlandı', 'Reddedildi', 'İptal edildi', M.NOT_IMPLEMENTED, M.SAFETY]);
    o.title = `${sec(nesne)} ${sec(dert)} ${sec(nesne).toLocaleLowerCase('tr')} ${int(30)}`;
    o.problem = `${sec(nesne)} ${sec(dert)}, ${sec(nesne)} ${sec(dert)}. Vardiyada ${int(40)} kez görüldü.`; o.solution = `${sec(care)} konulsun, ${sec(care)} eklensin.`;
    o.operation = sec(bolumler); o.author = uid(); o.owner = uid(); const y = U.find((u) => u.id === o.author); o.department = y.department; o.directorate = y.directorate;
    if (rnd() < 0.5) o.evaluator = uid(); else delete o.evaluator;
    o.location = sec(['', 'Hat 1', 'Çatı katı']); o.coAuthors = rnd() < 0.2 ? [uid()] : []; if (rnd() < 0.15) { o.anonymous = true; o.coAuthors = []; if (rnd() < 0.4) o.owner = o.author; } else delete o.anonymous;
    if (rnd() < 0.1) o.enteredBy = uid(); else delete o.enteredBy;
    if (o.status === M.SAFETY) { o.safety = { to: uid(), by: uid(), at: o.created, ...(rnd() < 0.8 ? { done: { by: 'x', at: o.created, note: 'ok' } } : {}) }; } else delete o.safety;
    o.history = Array.from({ length: 1 + int(3) }, () => ({ at: new Date(Date.parse(o.created) + int(1e9)).toISOString(), actor: uid(), text: o.status === 'Reddedildi' && rnd() < 0.5 ? 'Ön değerlendirme ret gerekçesi: uygun bulunmadı ' + int(99) : 'işlem' })); o.actions = Array.from({ length: int(3) }, (_, k) => ({ id: 'a' + k, title: 'iş', owner: uid(), status: sec(['Tamamlandı', 'Açık']), due: '2026-01-05' })); o.support = rnd() < 0.2 ? [{ id: 's', unit: 'IT', owner: uid(), blocking: true, status: 'Bekliyor' }] : [];
    o.gain = rnd() < 0.5 ? { amount: int(90000) + (rnd() < 0.2 ? 0.5 : 0), cost: int(5000), period: sec(['Aylık', 'Yıllık', 'Tek seferlik']), type: 'Parasal', approved: rnd() < 0.8, valid: sec([true, true, false, undefined]), approvedAt: o.stageAt, before: 'x', after: 'y', explanation: 'z', by: uid() } : undefined;
    o.rejectReason = o.status === 'Reddedildi' ? sec(M.REJECT_REASONS) : undefined; o.stageLog = [{ stage: 'Ön değerlendirme', from: o.created, to: o.stageAt }];
    ekle.run(ws, o.id, i + 1, JSON.stringify(o));
    if (ws === 'main' && (o.status === 'Tamamlandı' || rnd() < 0.05)) sqlite.prepare('INSERT INTO ws_reward (ws,id,pid,ord,rev,data) VALUES (?,?,?,?,1,?)').run(ws, 'OD-' + i, o.id, i + 1, JSON.stringify({ id: 'OD-' + i, proposalId: o.id, created: o.stageAt.slice(0, 10), status: sec(['Onay bekliyor', 'Onaylandı', 'Ödendi', 'Ödendi', 'Ödendi', 'Reddedildi', 'İptal edildi']), kind: 'amount', total: 100, ruleLabel: 'k', recipients: [{ userId: o.author, value: 100 }], basis: { score: 60, net: 1 } }));
    return o;
  };
  for (let i = 0; i < N; i++) uret(i);
  for (let i = 0; i < 5; i++) uret(i, 'v:ziyaretci');
  await A.arsivSemasi();
  const eslesme = () => sqlite.prepare('SELECT kisi,id FROM ws_kisi ORDER BY kisi,id').all().map((x) => x.kisi + '|' + x.id);
  const satir = () => sqlite.prepare('SELECT * FROM ws_liste ORDER BY id').all();
  const dolan = eslesme(), dolanL = satir(); assert.ok(dolan.length > N); assert.equal(dolanL.length, N, 'ziyaretçi alanı dar tabloya yazmaz');
  sqlite.exec("UPDATE ws_proposal SET data=data WHERE ws='main'");
  assert.deepEqual(eslesme(), dolan, 'tek seferlik doldurma ile tetikleyici aynı kişileri yazar');
  assert.deepEqual(satir(), dolanL, 'dar tabloda da');

  // 2) Her rol: yetki kümesi, açılış + eski sayfalar = bütün; özet sayıları, raporlar, süzgeçler.
  const docs = await store.loadDocs('main', ['settings', 'matrix']);
  docs.settings = { ...(docs.settings || {}), org: { departments: [], directorates: [{ name: mdr.directorate, division: 'Tedarik Direktörlüğü' }, { name: 'İdari Müdürlük', division: 'Tedarik Direktörlüğü' }, { name: 'Üretim Müdürlüğü', division: '' }], divisions: [{ name: 'Tedarik Direktörlüğü', group: '' }], groups: [], levels: { division: true, group: false } }, gainCheck: { enabled: true, days: 30, minAmount: 0, since: '2024-01-01' } };
  sqlite.prepare("INSERT OR REPLACE INTO ws_doc (ws,k,rev,data) VALUES ('main','settings',1,?)").run(JSON.stringify(docs.settings));
  const crypto = require('node:crypto'), oturum = (id) => { const t = 'jeton-' + id; sqlite.prepare('INSERT OR REPLACE INTO sessions (token,user_id,expires) VALUES (?,?,?)').run(crypto.createHash('sha256').update(t).digest('hex'), id, Date.now() + 1e7); return async (route, q = '', body) => { const r = await R[route][body ? 'POST' : 'GET'](new Request(origin + '/api/' + route + q, { method: body ? 'POST' : 'GET', headers: { Cookie: 'ivme_session=' + t, ...(body ? { 'Content-Type': 'application/json', Origin: origin } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })); return [r, await r.json()]; }; };
  const roller = [...new Map(U.filter((u) => u.active).map((u) => [u.role, u])).values()].concat(U.filter((u) => ['mud2', 'dir1', 'c1', 'c2'].includes(u.id)));
  sqlite.exec('UPDATE users SET must_change=0');
  const sayfala = async (req, sinir, q) => { let son = null, l = [], toplam; do { const [r, b] = await req('arsiv', '?' + new URLSearchParams([...new URLSearchParams(q), ['sinir', sinir], ['adet', '97'], ...(son ? [['son', son.tarih + '|' + son.id]] : [])])); assert.equal(r.status, 200, JSON.stringify(b)); toplam ??= b.toplam; l.push(...b.satirlar); son = b.son; } while (son); return { l, toplam }; };
  let arsivli = 0, kars = 0;
  for (const u of roller) {
    const req = oturum(u.id);
    buyuk(false); const [r1, tum] = await req('state'); assert.equal(r1.status, 200, u.role + JSON.stringify(tum).slice(0, 200)); assert.ok(!tum.state.arsiv);
    // Küçük kurumdaki yol da kişiyi eşlemeden okur; asıl kural canSee ile bütün öneriler üzerinden denetlenir.
    const ham = migrateState((await store.loadState('main')).state, await kisiler()), ctx = { users: await kisiler(), matrix: ham.matrix, org: ham.settings.org };
    assert.deepEqual(idler(tum.state.proposals), idler(ham.proposals.filter((p) => M.canSee(p, u, ctx))), u.role + ': SQL yetkisi canSee ile aynı');
    buyuk(true); const [, az] = await req('state'); const o = az.state.arsiv, tam = tum.state.proposals;
    if (!o) { assert.deepEqual(idler(az.state.proposals), idler(tam)); continue; }
    arsivli++;
    const sinir = o.sinir, eski = tam.filter((p) => L.arsivde(p, sinir)), acilis = az.state.proposals;
    assert.ok(acilis.length < tam.length); assert.ok(tam.filter((p) => !M.CLOSED.includes(p.status)).every((p) => acilis.some((x) => x.id === p.id)), 'açık işlerin hepsi açılışta gelir');
    assert.ok(tam.filter((p) => p.safety && !p.safety.done).every((p) => acilis.some((x) => x.id === p.id)), 'bekleyen acil risk açılışta gelir');
    const { gainCheckDue } = require(B + 'lib/gain-check.js');
    assert.deepEqual(idler(acilis.filter((p) => gainCheckDue(p, tum.state, U))), idler(tam.filter((p) => gainCheckDue(p, tum.state, U))), 'günü gelen kazanç kontrolü açılışta gelir');
    // Özet
    assert.equal(o.toplam, eski.length, u.role); assert.equal(acilis.filter((p) => !L.arsivde(p, sinir)).length + o.toplam, tam.length);
    for (const st of M.CLOSED) assert.equal(o.durumlar[st] || 0, eski.filter((p) => p.status === st).length, st);
    const g = M.approvedGainTotals(tam), g0 = M.approvedGainTotals(acilis.filter((p) => !L.arsivde(p, sinir)));
    assert.ok(Math.abs(g.firstYear - g0.firstYear - o.kazanc) <= 1, `${u.role} kazanç ${g.firstYear} ${g0.firstYear}+${o.kazanc}`); assert.ok(Math.abs(g.pending - g0.pending - o.bekleyen) <= 1);
    assert.equal(o.aktarilan, eski.some((p) => p.legacyNo));
    assert.deepEqual([...o.departmanlar].sort(), [...new Set(eski.map((p) => p.department).filter(Boolean))].sort());
    assert.deepEqual([...o.onerenler].sort(), [...new Set(eski.map((p) => p.author).filter((x) => x !== 'anonim'))].sort(), 'anonim öneren listede yok');
    // Ödüller: açılıştaki + sayfalar = bütün; kendi ödülünü gören kişide fark yok
    const od = (l) => [...new Map(l.map((x) => [x.id, x])).values()].sort((a, b) => (a.id < b.id ? -1 : 1));
    if (['admin', 'reward'].includes(u.role)) {
      const inen = [];
      for (const st of ['Ödendi', 'Reddedildi', 'İptal edildi']) { let son = null, b, n = 0; do { [, b] = await req('arsiv', '?' + new URLSearchParams({ odul: st, adet: '37', ...(son ? { son: son.created + '|' + son.id } : {}) })); inen.push(...b.oduller); n += b.oduller.length; assert.ok(b.oduller.every((x) => b.oneriler.some((p) => p.id === x.proposalId) || !tam.some((p) => p.id === x.proposalId)), 'ödülün önerisi de gelir'); son = b.oduller.at(-1); } while (!b.bitti); assert.equal(n, o.oduller[st] || 0); }
      assert.ok(az.state.rewards.length < tum.state.rewards.length); assert.deepEqual(od([...az.state.rewards, ...inen]), od(tum.state.rewards));
      assert.ok(az.state.rewards.filter((x) => /Onay/.test(x.status)).every((x) => acilis.some((p) => p.id === x.proposalId) || !tam.some((p) => p.id === x.proposalId)), 'süren ödülün önerisi açılışta');
    } else { assert.deepEqual(od(az.state.rewards), od(tum.state.rewards)); assert.equal((await req('arsiv', '?odul=Ödendi'))[0].status, 403); assert.deepEqual(o.oduller, {}); }
    // Eski sayfalar + açılış = bütün; rapor aynı
    const { l, toplam } = await sayfala(req, sinir, ''); assert.equal(toplam, l.length); assert.deepEqual(idler(l), idler(eski));
    assert.equal(new Set(l.map((p) => p.id)).size, l.length); assert.ok(l.every((p, i) => !i || l[i - 1].created >= p.created), 'yeniden eskiye');
    const birles = L.arsivEkle({ proposals: acilis }, l).proposals; assert.deepEqual(idler(birles), idler(tam));
    for (const pr of RB.presets('2025')) assert.deepEqual(RB.runReport([...birles].sort((a, b) => b.ord - a.ord), pr.config, U, []), RB.runReport(tam, pr.config, U, []), pr.name || 'rapor');
    assert.ok(!JSON.stringify(l).includes('Vardiyada'), 'listede uzun metin yok');
    // Listede görünen: sıradaki adım, son işlem, ret gerekçesi (tarayıcı karşılaştırması 27 Aralık 2026'da gerekçenin kaybolduğunu gösterdi)
    const { nextStep } = require(B + 'lib/next-step.js'), satirda = (p) => { const h = [...p.history].sort((a, b) => b.at.localeCompare(a.at)); return [nextStep(p, u.id), h[0], h.find((x) => x.text.includes('ret gerekçesi:')) && p.status === 'Reddedildi']; };
    const tamMap = new Map(tam.map((p) => [p.id, p])); for (const p of l) assert.deepEqual(satirda(p), satirda(tamMap.get(p.id)), p.id);
    // Süzgeçler: sunucunun süzdüğü = ekranın süzgeci
    const who = (id) => (id === 'anonim' ? 'Anonim çalışan' : ((x) => (x ? x.name + (x.active === 0 ? ' (pasif)' : '') : '—'))(U.find((y) => y.id === id)));
    for (let i = 0; i < 40; i++) {
      const p = sec(eski), f = { tab: sec(['all', 'all', 'mine', 'reviewed']) }, ist = () => rnd() < 0.25;
      if (rnd() < 0.5) f.search = sec([p.title.slice(0, 6), p.title.split(' ')[0].toLocaleUpperCase('tr'), 'IŞIK', 'isik', 'çatı', p.id.slice(3), 'eski-', who(p.author).slice(0, 5), 'yılmaz', 'anonim', "100%_'", 'ismaıl']);
      if (ist()) f.status = sec([...M.CLOSED, '__imported']); if (ist()) f.op = p.operation; if (ist()) f.dept = p.department; if (ist()) f.dir = p.directorate; if (ist() && p.author !== 'anonim') f.author = p.author; if (ist()) f.cat = p.category; if (ist()) f.loc = p.location; if (ist()) f.from = p.created.slice(0, 10); if (ist()) f.to = p.created.slice(0, 10);
      const c = await sayfala(req, sinir, L.arsivSorgusu(f)), bek = eski.filter(L.listeSuz(f, u.id, who));
      assert.deepEqual(idler(c.l), idler(bek), `${u.role} ${JSON.stringify(f)}`); assert.equal(c.toplam, bek.length); kars += bek.length > 0;
    }
    for (const f of [{ status: '__late' }, { unit: 'IT' }, { owner: 'c1' }, { status: 'Uygulamada' }]) { assert.equal(L.arsivSorgusu(f), null); assert.equal(eski.filter(L.listeSuz(f, u.id, who)).length, 0); }
    // Ayrıntı: görülen açılır, görülmeyen 404
    const [ra, a1] = await req('arsiv', '?id=' + l[0].id); assert.equal(ra.status, 200); assert.deepEqual(a1.oneri, tam.find((p) => p.id === l[0].id), 'ayrıntı bütün durumdakiyle aynı'); assert.deepEqual(a1.oduller, tum.state.rewards.filter((x) => x.proposalId === l[0].id));
    const gizli = ham.proposals.find((p) => !M.canSee(p, u, ctx)); if (gizli) { const [rg] = await req('arsiv', '?id=' + gizli.id); assert.equal(rg.status, 404); }
    // Tanınma ekranı: seçilerek okunan = bütün öneriler
    const { buildRecognition } = require(B + 'lib/recognition.js');
    for (const gun of [30, 365]) { const [, t] = await req('recognition', '?gun=' + gun); const b = JSON.parse(JSON.stringify(buildRecognition(ham, ctx.users, u.id, new Date(), gun))); assert.deepEqual({ ...t, highlights: t.highlights.map(({ canOpen, ...x }) => x) }, { enabled: true, ...b }); }
  }
  assert.ok(arsivli >= 4, 'arşivi olan rol sayısı ' + arsivli); assert.ok(kars > 60, 'boş olmayan süzgeç ' + kars);

  // 3) Kısmi yenileme: eski bir kayıt değişince özet de gelir; değişmediyse gelmez.
  buyuk(true);
  const yon = oturum('admin'); let [, b] = await yon('state'); const sinir = b.state.arsiv.sinir;
  const eskiId = (await sayfala(yon, sinir, '')).l[0].id, acikId = b.state.proposals.find((p) => !M.CLOSED.includes(p.status) && p.created > sinir).id;
  let [r, c] = await yon('command', '', { action: 'comment', id: acikId, text: 'ısınma', version: b.version }); assert.equal(r.status, 200, JSON.stringify(c)); [, b] = await yon('state');
  await yon('command', '', { action: 'comment', id: acikId, text: 'yeni not', version: b.version }); let [, dl] = await yon('state', `?v=${b.version}&s=${sinir}`); assert.ok(dl.delta && !dl.arsiv);
  await store.loadState('main', { yalniz: { ids: [eskiId] } }).then(async (x) => { x.state.proposals[0].status = 'Uygulamada'; assert.ok((await store.saveChanges('main', x.snap, x.state)).ok); });
  [, dl] = await yon('state', `?v=${dl.version}&s=${sinir}`); assert.equal(dl.arsiv.toplam, b.state.arsiv.toplam - 1); assert.equal(dl.proposals[0].id, eskiId);

  // 4) Benzer öneri: dizinden bulunan = bütün metinleri okuyan arama; değişiklik, silme, yeni eş anlamlı sonrası da.
  const dogrula = async (es, ne) => {
    while (!(await D.dizinle(es, 20)));
    const hepsi = (await store.loadState('main')).state.proposals; let bulunan = 0;
    assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM ws_dizin').get().n, hepsi.length, ne);
    assert.deepEqual(sqlite.prepare('SELECT k,adet FROM ws_kelime_say WHERE adet<>0 ORDER BY k').all().map((x) => [x.k, x.adet]), sqlite.prepare('SELECT k,COUNT(*) adet FROM ws_kelime GROUP BY k ORDER BY k').all().map((x) => [x.k, x.adet]), ne + ': sayaç');
    for (let i = 0; i < 40; i++) {
      const h = i % 2 ? sec(hepsi) : { title: `${sec(nesne)} ${sec(dert)}`, problem: `${sec(nesne)} ${sec(dert)}`, solution: sec(care), operation: sec(bolumler), category: sec(ornek).category };
      const e = S.findSimilar(h, hepsi, es), y = await D.dizindenBul(h, es);
      assert.deepEqual(y.map((x) => x.score), e.map((x) => x.score), `${ne}: ${h.title}`);
      // Aynı puanlılar yer değiştirebilir; son puandan yüksek olanların hepsi aynı olmalı.
      const sonPuan = e.at(-1)?.score, ust = (l, id) => l.filter((x) => x.score > sonPuan).map(id).sort(); assert.deepEqual(ust(y, (x) => x.id), ust(e, (x) => x.proposal.id)); bulunan += e.length;
    }
    assert.ok(bulunan > 100, 'boş karşılaştırma');
  };
  await dogrula([], 'ilk kurulum');
  { const x = await store.loadState('main', { yalniz: { ids: [eskiId, acikId] } }); x.state.proposals.find((p) => p.id === acikId).title = 'Bambaşka vinç halatı aşınıyor'; x.state.proposals = x.state.proposals.filter((p) => p.id !== eskiId); assert.ok((await store.saveChanges('main', x.snap, x.state)).ok); }
  await dogrula([], 'değişiklik ve silme'); assert.ok(!eslesme().some((x) => x.endsWith('|' + eskiId)), 'silinen önerinin eşlemesi kalmaz');
  await dogrula([['vinç', 'kaldırma aracı'], ['raf', 'stand']], 'yeni eş anlamlı');
  await Promise.all([D.dizinle([], 5000), D.dizinle([], 5000)]); await dogrula([], 'aynı anda iki işleme');
  // Uç: büyük yolda bütün öneriler okunmaz, yanıt küçük yolla aynı.
  const ist = { title: 'Akü geç geliyor', problem: 'Forklift aküsü geç geliyor', solution: 'kontrol listesi', operation: bolumler[0], category: '' };
  buyuk(false); const [, k1] = await yon('similar', '', ist); buyuk(true); sqlLog.length = 0; const [, k2] = await yon('similar', '', ist);
  assert.deepEqual(k2.items.map((x) => [x.score, [...x.shared].sort()]), k1.items.map((x) => [x.score, [...x.shared].sort()])); assert.ok(!sqlLog.some((q) => /FROM ws_proposal WHERE ws=\? ORDER BY ord/.test(q)), 'bütün öneriler okunmamalı');
  buyuk(false); const [, i1] = await yon('similar', '?id=' + acikId); buyuk(true); const [, i2] = await yon('similar', '?id=' + acikId); assert.deepEqual(i2.blocking, i1.blocking); assert.deepEqual(i2.items.map((x) => x.score), i1.items.map((x) => x.score));
  // D1'in SQLite'tan dar sınırları node:sqlite'ta yok (27 Aralık 2026: 9 parçalı UNION testten geçti, gerçek sunucu açılmadı).
  const D1 = [...new Set(tumSql)]; for (const q of D1) { for (const k of q.split(';')) assert.ok((k.match(/\b(UNION|EXCEPT|INTERSECT)\b/g) || []).length < 5, 'D1: birleşik sorguda en çok 5 parça: ' + k.slice(0, 120)); assert.ok(q.length < 100000, 'D1: sorgu en çok 100 KB'); }
  assert.ok(D1.length > 50);
  console.log(`Büyük veri entegrasyonu geçti: ${roller.length} rol, ${arsivli} arşivli; yetki, özet, sayfalar, raporlar, süzgeçler (${kars} dolu), tanınma, kısmi yenileme ve kelime dizini bütün okuyan yolla aynı. Tohum ${TOHUM}.`);
})().catch((e) => { console.error(e); process.exit(1); });
