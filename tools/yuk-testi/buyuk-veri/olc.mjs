// Kurum kipindeki yerel sunucuyu (127.0.0.1:8787) rol rol ölçer: süre, yanıt boyu, bellek. node olc.mjs [tek]
import {readFileSync,readdirSync} from 'node:fs';const H='http://127.0.0.1:8787';
const rss=()=>{let w=0,n=0;for(const p of readdirSync('/proc').filter(x=>/^\d+$/.test(x)))try{const c=readFileSync(`/proc/${p}/cmdline`,'utf8'),m=/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${p}/status`,'utf8'))?.[1]/1024||0;if(/workerd/.test(c.split('\0')[0]))w+=m;else if(/wrangler/.test(c))n+=m}catch{}return `${Math.round(w)}+${Math.round(n)}MB`};
async function ist(ad,yol,cer,g){const t=performance.now();let r,b='';try{r=await fetch(H+yol,{method:g?'POST':'GET',headers:{...(g?{'content-type':'application/json',origin:H}:{}),...(cer?{cookie:cer}:{})},body:g&&JSON.stringify(g),signal:AbortSignal.timeout(120000)});b=await r.text()}catch(e){b=String(e.cause||e)}
 const ms=Math.round(performance.now()-t);let j;try{j=JSON.parse(b)}catch{}if(ad)console.log(`${ad.padEnd(34)} ${String(r?.status||'KOPTU').padEnd(5)} ${String(ms).padStart(7)} ms ${(b.length/1e6).toFixed(2).padStart(8)} MB  ${rss()} ${r?.ok?'':(j?.error||b).slice(0,110)}`);return{r,j,ms}}
const gir=async u=>{const x=await ist('giriş '+u,'/api/auth',0,{username:u,password:'Kaizen123!'});return x.r?.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ')};
console.log('boşta',rss());const roller={'çalışan':'k33','müdür':'mudur.lojistik','ön değ.':'on.lojistik','direktör':'direktor','yönetici':'admin'};const C={},V={},D={};
for(const[r,u]of Object.entries(roller)){C[r]=await gir(u);for(let i=0;i<(r==='yönetici'||r==='direktör'?1:2);i++){const x=await ist(`${r}: ekran verisi`,'/api/state',C[r]);V[r]=x.j?.version;D[r]=x.j;if(i==0&&x.j?.state)console.log('   görülen öneri',x.j.state.proposals.length)}}
const v=V['çalışan'];await ist('çalışan: 30 sn yoklama',`/api/state?v=${v}&uv=${D['çalışan']?.uv}`,C['çalışan']);
await ist('çalışan: benzer öneri uyarısı','/api/similar',C['çalışan'],{title:'Forklift akülerinin şarj kuralı',problem:'Aküler yarı doluyken şarja takılıyor',solution:'%30 altına inince şarj',operation:'Bakım',category:'Maliyet'});
const y=await ist('çalışan: yeni öneri','/api/command',C['çalışan'],{action:'create',version:v,title:'Yeni deneme önerisi raf etiketi',problem:'Etiketler okunmuyor, her vardiyada geri dönülüyor.',solution:'Etiketler lamine edilsin.',operation:'Kalite Kontrol',category:'Maliyet',location:'Hat 2'});
await ist('çalışan: tanınma ekranı','/api/recognition?gun=90',C['çalışan']);
const o=D['ön değ.']?.state?.proposals.find(p=>p.status==='Ön değerlendirme'&&p.owner==='u8');
if(o){await ist('ön değ.: yorum','/api/command',C['ön değ.'],{action:'comment',id:o.id,text:'Ölçüm nerede yapıldı?',version:V['ön değ.']});await ist('ön değ.: benzerler','/api/similar?id='+o.id,C['ön değ.']);
const s=await ist('','/api/state',C['ön değ.']);const a=await ist('ön değ.: kabul','/api/command',C['ön değ.'],{action:'accept',id:o.id,version:s.j?.version,note:'Uygun'})}
await ist('müdür: fark yenileme',`/api/state?v=${V['müdür']}`,C['müdür']);
if(process.argv[2]!=='tek'){const t=performance.now();const s=await Promise.all(Array.from({length:10},()=>ist('','/api/state',C['müdür'])));console.log('10 müdür aynı anda',s.map(x=>(x.r?.status||'KOPTU')+':'+x.ms).join(' '),Math.round(performance.now()-t),'ms',rss())}
console.log('sağlık',(await ist('','/api/saglik')).r?.status);
