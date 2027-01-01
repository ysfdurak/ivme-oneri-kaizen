// Gövdesi "null" (ya da sayı, dizi, yazı) olan istek sunucu hatası değil istemci hatasıdır: notify ve raporlarim 500 veriyordu
// (1 Ocak 2027). Yeni uç eklenince kendiliğinden denenir.
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const path=require('node:path');const Module=require('node:module');
const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync('drizzle/0000_high_proudstar.sql','utf8'));
const db={prepare(sql){return {params:[],bind(...params){this.params=params;return this},async first(){return sqlite.prepare(sql).get(...this.params)||null},async all(){return {results:sqlite.prepare(sql).all(...this.params)}},async run(){if(/^\s*(SELECT|WITH)\b/i.test(sql))return{results:sqlite.prepare(sql).all(...this.params),meta:{changes:0}};const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const original=Module._load;Module._load=function(name,parent,...rest){if(name==='cloudflare:workers')return {env:{DB:db}};return original.call(this,name,parent,...rest)};
const R=n=>require('/tmp/kaizen-server-tests/app/api/'+n+'/route.js');const origin='https://kaizen.test';
async function post(route,govde,cookie){const r=await R(route).POST(new Request(origin+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...(cookie?{Cookie:cookie}:{})},body:govde}));const c=r.headers.get('set-cookie');return {s:r.status,b:await r.json().catch(()=>({})),c:c?c.split(';')[0]:''};}
(async()=>{
let r=await post('auth',JSON.stringify({username:'admin',password:'Kaizen123!'}));
r=await post('auth',JSON.stringify({action:'password',oldPassword:'Kaizen123!',password:'YeniSifre-2026'}),r.c);assert.equal(r.s,200);const adm=r.c;
const uclar=fs.readdirSync('app/api').filter(x=>fs.existsSync('app/api/'+x+'/route.ts')&&R(x).POST);assert.ok(uclar.length>8);
const kotu=[];
for(const u of uclar)for(const g of ['null','5','"x"','[]'])for(const c of ['',adm]){const ad=u+' '+g+(c?' girişli':'');
 try{const x=await post(u,g,c);if(x.s>=500)kotu.push(ad+' '+x.s);if(c&&g==='null'&&['notify','raporlarim'].includes(u))assert.equal(x.s,400,ad)}catch(e){kotu.push(ad+': '+e.message)}}
assert.deepEqual(kotu,[]);
console.log('Boş gövde entegrasyonu geçti: '+uclar.length+' uçta null, sayı, yazı ve dizi 500 vermez.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>sqlite.close());
