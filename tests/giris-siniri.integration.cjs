// Giriş sınırı (19 Aralık 2026 kullanıcı kararı, artan bekleme + IP başına sınır). Eski kod: 5 hatalı denemede hesap
// 5 dakika kilitleniyor, doğru şifre de 401 alıyordu (kilitle engelleme); ağ başına sınır yoktu (parola püskürtme).
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const Module=require('node:module');
const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync('drizzle/0000_high_proudstar.sql','utf8'));
const db={prepare(sql){return {params:[],bind(...params){this.params=params;return this},async first(){return sqlite.prepare(sql).get(...this.params)||null},async all(){return {results:sqlite.prepare(sql).all(...this.params)}},async run(){if(/^\s*(SELECT|WITH)\b/i.test(sql))return{results:sqlite.prepare(sql).all(...this.params),meta:{changes:0}};const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const original=Module._load;Module._load=function(name,parent,...rest){if(name==='cloudflare:workers')return {env:{DB:db}};return original.call(this,name,parent,...rest)};
const auth=require('/tmp/kaizen-server-tests/app/api/auth/route.js');
const origin='https://kaizen.test';
const dene=async(username,password,ip='198.51.100.7',extra={})=>{const r=await auth.POST(new Request(origin+'/api/auth',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','cf-connecting-ip':ip,...extra},body:JSON.stringify({username,password})}));return [r.status,(await r.json()).error||'',r.headers.get('retry-after')];};
const beklemeyiBitir=()=>{try{sqlite.prepare("UPDATE giris_siniri SET until=0 WHERE k LIKE 'u:%'").run()}catch{}};
(async()=>{
await dene('kimse','x');beklemeyiBitir();
// 1) Kilit yok: 3 hatadan sonra artan bekleme; bekleme bitince doğru şifre girer
for(let i=0;i<3;i++)assert.equal((await dene('kazanc','yanlis'+i))[0],401);
let [st,msg,ra]=await dene('kazanc','yanlis3');assert.equal(st,401,'4. hata değerlendirilir');
[st,msg,ra]=await dene('kazanc','Kaizen123!');assert.equal(st,429,'beklemede doğru şifre de değerlendirilmez');assert.match(msg,/saniye sonra tekrar deneyin/);assert.equal(ra,'1');
beklemeyiBitir();[st]=await dene('kazanc','Kaizen123!');assert.equal(st,200,'bekleme bitince doğru şifre girer (5 dk kilit yok)');
// 2) Bekleme artar (1, 2, 4… sn) ve en çok 1 dakika
const {bekleme}=require('/tmp/kaizen-server-tests/lib/giris-siniri.js');
assert.deepEqual([1,2,3,4,5,6,7,20].map(n=>bekleme(n)),[0,0,0,1000,2000,4000,8000,60000]);
// 3) Var olmayan kullanıcı adı da aynı muameleyi görür (hesabın varlığı anlaşılmaz)
for(let i=0;i<4;i++)await dene('olmayan.kisi','x'+i);
assert.equal((await dene('olmayan.kisi','x'))[0],429);
// 4) Ağ başına sınır: 100 hatalı denemeden sonra o ağdan gelen hatalı denemede bekleme hemen başlar; doğru şifre yine girer
sqlite.prepare("DELETE FROM giris_siniri").run();
const ag='203.0.113.9';
for(let i=0;i<100;i++){const [s]=await dene('kisi'+i,'Kaizen123!-yanlis',ag);assert.equal(s,401);}
[st,msg]=await dene('calisan','yanlis',ag);assert.equal(st,429,'ağ sınırı aşılınca hatalı deneme 429');assert.match(msg,/Bu ağdan çok sayıda hatalı giriş denemesi/);
beklemeyiBitir();
[st]=await dene('admin','Kaizen123!',ag);assert.equal(st,200,'doğru şifre ağ sınırında da geçer');
// Başka ağ etkilenmez
[st]=await dene('calisan','yanlis','192.0.2.44');assert.equal(st,401);
// 4b) IPv6: aynı bağlantı (/64) adres değiştirerek ağ sınırını aşamaz (DIY-02)
sqlite.prepare("DELETE FROM giris_siniri").run();
for(let i=0;i<100;i++)await dene('v6kisi'+i,'yanlis','2a02:1:2:3::'+(i+1).toString(16));
[st]=await dene('v6baska','yanlis','2a02:1:2:3:ffff::1');assert.equal(st,429,'aynı /64 tek ağ sayılır');
[st]=await dene('v6baska2','yanlis','2a02:1:2:4::1');assert.equal(st,401,'başka /64 etkilenmez');beklemeyiBitir();
// 5) Kendi sunucusunda (Caddy arkasında) adres X-Forwarded-For'un son değerinden okunur
const {istemciIp}=require('/tmp/kaizen-server-tests/lib/giris-siniri.js');
assert.equal(istemciIp(new Request(origin,{headers:{'cf-connecting-ip':'127.0.0.1','x-forwarded-for':'10.0.0.1, 192.0.2.5'}})),'192.0.2.5');
assert.equal(istemciIp(new Request(origin,{headers:{'cf-connecting-ip':'198.51.100.1','x-forwarded-for':'1.2.3.4'}})),'198.51.100.1','Cloudflare adresi sahte başlıkla değişmez');
// 6) Aynı anda gönderilen 30 deneme serbest hakkı aşamaz
sqlite.prepare("DELETE FROM giris_siniri").run();
const kodlar=await Promise.all(Array.from({length:30},(_,i)=>dene('teknik','yanlis'+i).then(r=>r[0])));
assert.ok(kodlar.filter(k=>k===401).length<=3,'yarışta en çok 3 deneme değerlendirilir: '+kodlar.join(','));
console.log('Giriş sınırı integration passed: no account lock, growing wait (1,2,4… s, max 60 s), unknown usernames alike, per-network limit with correct password passing, proxy address, race.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>sqlite.close());
