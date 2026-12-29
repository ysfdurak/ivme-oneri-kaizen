// Yayınlanmış sürümün notuna sonradan satır eklenmiş mi? "Sıradaki sürüm" dalı ana dalı alınca git, bekleyen kararları
// çakışma vermeden yayınlanmış sürümün başlığı altına koydu (29 Aralık 2026, 2.6.0). Kullanım:
//   node tools/surum-notu-kontrol.mjs <ana daldaki CHANGELOG> [bu daldaki CHANGELOG]
import { readFileSync } from 'node:fs';
const bolumler = (metin) => {
  const b = {};
  let ad = null;
  for (const s of metin.split('\n')) {
    const m = /^## \[([^\]]+)\]/.exec(s);
    if (m) b[(ad = m[1])] = [];
    else if (ad && s.trim()) b[ad].push(s);
  }
  return b;
};
const [ana, dal] = [process.argv[2], process.argv[3] || 'CHANGELOG.md'].map((f) => bolumler(readFileSync(f, 'utf8')));
const hata = [];
for (const [surum, satirlar] of Object.entries(ana)) {
  if (surum === 'Yayınlanmadı') continue;
  if (!dal[surum]) { hata.push(`[${surum}] bölümü silinmiş`); continue; }
  for (const s of dal[surum]) if (!satirlar.includes(s)) hata.push(`[${surum}] yayınlanmış, yeni satır [Yayınlanmadı] altına yazılır: ${s.slice(0, 100)}`);
}
for (const h of hata) console.log('HATA:', h);
if (!hata.length) console.log('CHANGELOG.md: yayınlanmış sürümlerin notları değişmemiş');
process.exit(hata.length ? 1 : 0);
