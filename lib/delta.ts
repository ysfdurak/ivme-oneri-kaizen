/** İstemcinin elindeki duruma sunucunun kısmi yenilemesini (GET /api/state → delta) işler.
 * - Gelen öneriler aynı kimlikli eskinin yerine geçer ya da (yeni / yeni görünür olduysa) eklenir.
 * - removed: silinen ya da kullanıcının artık görmediği öneriler listeden çıkar.
 * - Sıra sunucudaki ord'a göre (büyük ord önce: yeni öneri en üstte); ord'u olmayan eski kayıt yerinde kalır.
 * - audit: yalnız yöneticiye gelir; yeni satırlar geçmişin başına eklenir.
 * Saf işlev: elindeki durumu değiştirmez, yenisini döner. */
export function mergeDelta<S extends { proposals: any[]; audit?: any[] }>(
  s: S,
  b: { proposals?: any[]; removed?: string[]; audit?: any[] },
): S {
  const gone = new Set(b.removed || []);
  const incoming = new Map((b.proposals || []).map((p) => [p.id, p]));
  const list = s.proposals.filter((p) => !gone.has(p.id)).map((p) => incoming.get(p.id) || p);
  const have = new Set(list.map((p) => p.id));
  for (const p of b.proposals || []) if (!have.has(p.id)) list.push(p);
  const ord = (p: any) => (typeof p.ord === "number" ? p.ord : -Infinity);
  // Kararlı sıralama: ord'u eşit ya da eksik olanlar kendi aralarında yerini korur.
  const sorted = list
    .map((p, i) => [p, i] as const)
    .sort((x, y) => (ord(y[0]) === ord(x[0]) ? x[1] - y[1] : ord(y[0]) > ord(x[0]) ? 1 : -1))
    .map(([p]) => p);
  return {
    ...s,
    proposals: sorted,
    ...(b.audit?.length ? { audit: [...b.audit, ...(s.audit || [])] } : {}),
  };
}
