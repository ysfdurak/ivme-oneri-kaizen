// Örnek verinin zaman çizelgesi (kör test, 18.12.2026: "kayıtlarda saatler 2'li 2'li tekrarlı").
// Eski üretici geçmiş kayıtlarını aşama sınırlarına oranla dağıtıyordu: farklı kişilerin iki ayrı adımı aynı saniyeye
// düşüyor, saatler gece yarısına dağılıyordu. Kural:
//  1. Aşama sınırları (oluşturma ve her aşamanın bitişi) mesai saatine (TR 08:30–17:30, hafta içi) çekilir, sıra korunur.
//  2. "A → B" geçişi, stageLog'daki A aşamasının bitişine yazılır; geçişler sırayla ilerler.
//  3. Geçiş olmayan kayıt (aksiyon, not, puan) aynı kişinin işi gibi bir sonraki geçişten birkaç dakika–saat önceye yayılır.
// Gün değişmez: aylık raporlar ve örnek sayılar aynı kalır.
const MIN = 60_000,
  TR = 3 * 3_600_000;

/** Aynı TR gününde mesai saatine çek (08:30–17:30); hafta sonuysa bir önceki cumaya değil, aynı günün mesaisine. */
export function mesaiye(t: number, r: () => number) {
  const tr = new Date(t + TR);
  const gun = Date.UTC(tr.getUTCFullYear(), tr.getUTCMonth(), tr.getUTCDate());
  const dk = 8 * 60 + 30 + Math.floor(r() * 9 * 60);
  return gun - TR + dk * MIN + Math.floor(r() * 60) * 1000;
}

export function zamanla(p: any, r: () => number, sinir = Date.now()) {
  const log: any[] = p.stageLog || [];
  // 1) Sınırlar: oluşturma + her aşamanın bitişi; mesaiye çek, sırayı koru.
  const ham = [Date.parse(p.created), ...log.map((l) => Date.parse(l.to))];
  const s: number[] = [];
  ham.forEach((t, i) => {
    let m = mesaiye(t, r);
    if (i && m <= s[i - 1]) m = s[i - 1] + (20 + Math.floor(r() * 70)) * MIN;
    s.push(Math.min(m, sinir));
  });
  p.created = new Date(s[0]).toISOString();
  log.forEach((l, i) => {
    l.from = new Date(s[i]).toISOString();
    l.to = new Date(s[i + 1]).toISOString();
  });
  if (log.length) p.stageAt = new Date(s[log.length]).toISOString();
  else if (p.stageAt) p.stageAt = p.created;
  // 2) Geçmiş (en yeni başta tutulur): eskiden yeniye çöz.
  const h: any[] = (p.history || []).slice().reverse();
  let j = 0; // sıradaki aşama sınırı (log indeksi)
  const yer: (number | null)[] = h.map((x) => {
    const m = /^(.+?) → /.exec(String(x.text || ""));
    if (!m) return null;
    while (j < log.length && log[j].stage !== m[1]) j++;
    if (j >= log.length) return null;
    return s[++j];
  });
  // 3) Geçiş olmayanlar: önceki geçişi aynı kişi yaptıysa ondan birkaç dakika sonra (ör. kabul notu kabulle birlikte),
  //    yoksa sonraki geçişin öncesine yayılır (ör. aksiyonlar uygulama aşamasında).
  let son = s[0],
    sonKisi = "";
  for (let i = 0; i < h.length; i++) {
    if (yer[i] !== null) {
      son = yer[i]!;
      sonKisi = h[i].actor || "";
      h[i].at = new Date(son).toISOString();
      continue;
    }
    if (i === 0 && /gönderildi|submitted/i.test(String(h[i].text))) {
      h[i].at = p.created;
      continue;
    }
    if (sonKisi && h[i].actor === sonKisi) {
      son += (2 + Math.floor(r() * 6)) * MIN;
      h[i].at = new Date(Math.min(son, sinir)).toISOString();
      continue;
    }
    let k = i;
    while (k < h.length && yer[k] === null) k++;
    const sonraki = k < h.length ? yer[k]! : Math.min(sinir, son + 2 * 86_400_000);
    const adet = k - i + 1;
    for (let q = i; q < k; q++) {
      const pay = (q - i + 1) / adet;
      const t = Math.max(son + MIN, sonraki - Math.max(MIN, (1 - pay) * Math.min(sonraki - son, 3 * 3_600_000)));
      h[q].at = new Date(Math.min(t, sinir)).toISOString();
    }
    i = k - 1;
  }
  p.history = h.reverse();
}
