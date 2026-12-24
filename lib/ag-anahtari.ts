/** Sınır sayacında kullanılan ağ kimliği. Bir ev ya da telefon bağlantısı bütün bir IPv6 /64 bloğu alır ve istediği kadar
 *  adres üretebilir; tam adresle saymak sınırı etkisiz bırakır (denetim DIY-02). IPv4 olduğu gibi kalır; IPv6 biçiminde
 *  yazılmış IPv4 (::ffff:10.0.0.5) IPv4 sayılır, yoksa bütün IPv4 kullanıcıları tek sayaca düşerdi. */
export function sinirAnahtari(ip: string): string {
  const a = String(ip || '').trim().replace(/^::ffff:(?=\d+\.)/i, '');
  if (!a.includes(':')) return a;
  const [bas, son] = a.toLowerCase().split('::');
  const parca = (s?: string) => (s ? s.split(':') : []);
  const [b, k] = [parca(bas), parca(son)];
  const tam = son === undefined ? b : [...b, ...Array(Math.max(0, 8 - b.length - k.length)).fill('0'), ...k];
  return tam.slice(0, 4).map((x) => (parseInt(x, 16) || 0).toString(16)).join(':') + '::/64';
}
