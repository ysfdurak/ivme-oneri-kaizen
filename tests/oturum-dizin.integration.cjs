// Giriş yolunda oturum tablosu (Kalkan gece yük testi, 19-20 Aralık 2026). Kalkan'da kurum kipinde p95 600 ms'ye çıktı:
// her girişte süresi geçmiş oturum silme dizinsiz tam tarama yapıyordu ve silme + oturum + denetim ayrı yazmalardı.
// İvme'de giriş aynı kalıptaydı: hesabın sayacını silme, DELETE FROM sessions WHERE expires<? (dizinsiz) ve yeni oturum
// üç ayrı D1 isteğiydi. Eski kodda kırmızıydı.
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const Module=require('node:module');
// Göçü uygulanmış ama dizinsiz eski veritabanı (yalnız 0000 + 0001): dizin ilk istekte ensureBaseSchema ile kurulmalı
const sqlite=new DatabaseSync(':memory:');
for(const f of ['drizzle/0000_high_proudstar.sql','drizzle/0001_bildirimler.sql'])sqlite.exec(fs.readFileSync(f,'utf8').replaceAll('--> statement-breakpoint',''));
let toplu=0;const yazmalar=[];
const yaz=(sql,topluda)=>{if(/^\s*(INSERT|UPDATE|DELETE)\b/i.test(sql)&&/\b(sessions|giris_siniri)\b/.test(sql))yazmalar.push({sql,topluda})};
const db={prepare(sql){return {sql,params:[],bind(...params){this.params=params;return this},async first(){return sqlite.prepare(sql).get(...this.params)||null},async all(){return {results:sqlite.prepare(sql).all(...this.params)}},async run(topluda=false){if(/^\s*(SELECT|WITH)\b/i.test(sql))return{results:sqlite.prepare(sql).all(...this.params),meta:{changes:0}};yaz(sql,topluda);const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){toplu++;sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run(true));sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const original=Module._load;Module._load=function(name,parent,...rest){if(name==='cloudflare:workers')return {env:{DB:db}};return original.call(this,name,parent,...rest)};
const auth=require('/tmp/kaizen-server-tests/app/api/auth/route.js');
const origin='https://kaizen.test';
const gir=async(username,password)=>{const r=await auth.POST(new Request(origin+'/api/auth',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','cf-connecting-ip':'198.51.100.7'},body:JSON.stringify({username,password})}));return r.status;};
(async()=>{
assert.equal(await gir('kimse','x'),401);   // tohum ve tablolar kurulsun
const an=Date.now();
const ekle=sqlite.prepare('INSERT INTO sessions (token,user_id,expires) VALUES (?,?,?)');
sqlite.exec('BEGIN');for(let i=0;i<5000;i++)ekle.run('eski-'+i,'admin',an+(i%2?1:-1)*3600000);sqlite.exec('COMMIT');
sqlite.prepare("UPDATE giris_siniri SET until=0").run();
yazmalar.length=0;toplu=0;
assert.equal(await gir('admin','Kaizen123!'),200);
const oturum=yazmalar.filter(y=>/sessions/.test(y.sql));
assert.equal(oturum.length,2,'silme + yeni oturum: '+JSON.stringify(yazmalar));
assert.ok(toplu===1&&oturum.every(y=>y.topluda)&&yazmalar.filter(y=>/giris_siniri/.test(y.sql)&&/^\s*DELETE/i.test(y.sql)).every(y=>y.topluda),'giriş yazmaları tek toplu yazmada olmalı: '+JSON.stringify(yazmalar)+' toplu='+toplu);
assert.equal(sqlite.prepare('SELECT count(*) n FROM sessions WHERE expires<?').get(an).n,0,'süresi geçmiş oturumlar silindi');
const plan=sqlite.prepare('EXPLAIN QUERY PLAN DELETE FROM sessions WHERE expires<?').all(an).map(r=>r.detail);
assert.ok(!plan.some(d=>/^SCAN sessions/.test(d)),'oturum silme tam tarama: '+plan.join(' | '));
// Göçlerin hepsini uygulayan yeni veritabanında da dizin var (wrangler d1 migrations apply)
const yeni=new DatabaseSync(':memory:');
for(const e of JSON.parse(fs.readFileSync('drizzle/meta/_journal.json','utf8')).entries)yeni.exec(fs.readFileSync(`drizzle/${e.tag}.sql`,'utf8').replaceAll('--> statement-breakpoint',''));
assert.ok(yeni.prepare("SELECT 1 FROM sqlite_master WHERE type='index' AND name='sessions_expires'").get(),'göçte sessions_expires');
yeni.close();
console.log('Oturum dizini integration passed: login writes in one batch, expired-session delete uses sessions_expires (old DB gets it at first request), migration has the index.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>sqlite.close());
