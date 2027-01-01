/* Ayar taslağı, arka planda yenilenen kayıtla nasıl buluşur (1 Ocak 2027): listenin tamamı gönderildiği için eldeki eski liste
 * öteki sekmenin eklediğini siliyordu. İkisi birleştirilir; aynı yer iki tarafta değiştiyse eldeki kalır ve söylenir. */
const js = (x: unknown) => JSON.stringify(x ?? null);
const nesne = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

const kimlik = (x: any): string | null =>
  typeof x === "string" ? x : nesne(x) ? ((["id", "key", "operation", "name", "title", "label"].map((k) => x[k]).find((v) => typeof v === "string" && v) as string) ?? null) : null;
/** "Ekle"ye basılıp adı yazılmamış satırlar çıkarılmış hâli. */
export const bosSatirsiz = (x: any): any =>
  Array.isArray(x)
    ? x.filter((s) => !(nesne(s) && ["name", "title", "label"].some((k) => k in s) && !["name", "title", "label"].some((k) => String(s[k] ?? "").trim()))).map(bosSatirsiz)
    : nesne(x) ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, bosSatirsiz(v)])) : x;
/** Üç yönlü birleştirme (Tanımlar): eldeki düzenleme, dayandığı kayıt ve sunucudaki yeni kayıt. Aynı yer iki tarafta
 * değiştiyse eldeki kalır, `cakisma` sayılır. */
export function ucluBirlestir<T>(temel: T, yerel: T, yeni: T): { deger: T; cakisma: number } {
  let cakisma = 0;
  const gez = (t: any, y: any, n: any): any => {
    if (js(y) === js(t)) return n;
    if (js(n) === js(t) || js(n) === js(y)) return y;
    if (nesne(t) && nesne(y) && nesne(n)) {
      const c: Record<string, unknown> = {};
      for (const k of new Set([...Object.keys(n), ...Object.keys(y)])) {
        const v = gez(t[k], y[k], n[k]);
        if (v !== undefined) c[k] = v;
      }
      return c;
    }
    if (Array.isArray(t) && Array.isArray(y) && Array.isArray(n)) {
      const harita = (l: any[]) => new Map(l.map((x) => [kimlik(x), x]));
      // Elde adı henüz yazılmamış satır ("Departman ekle"ye yeni basıldı) eşlenemez ama eşlemeyi de bozmaz: yerinde kalır. Ötekinin
      // eklediği sona gelir ki yazılmakta olan satır kaymasın.
      const adsiz = y.filter((x) => kimlik(x) === null);
      if (adsiz.length) {
        const c = gez(t, y.filter((x) => kimlik(x) !== null), n) as any[];
        const C = harita(c);
        const eldeki = y.flatMap((x) => (kimlik(x) === null ? [x] : C.has(kimlik(x)) ? [C.get(kimlik(x))] : []));
        return [...eldeki, ...c.filter((x) => !eldeki.includes(x))];
      }
      const [T, Y, N] = [harita(t), harita(y), harita(n)];
      if (![T, Y, N].some((m, i) => m.has(null) || m.size !== [t, y, n][i].length)) {
        // Sıra elde değiştiyse eldeki, değişmediyse sunucudaki esas alınır; öteki tarafın eklediği sona gelir.
        const sira = js([...Y.keys()].filter((k) => T.has(k))) === js([...T.keys()].filter((k) => Y.has(k))) ? [...N.keys(), ...Y.keys()] : [...Y.keys(), ...N.keys()];
        return [...new Set(sira)].flatMap((k) => {
          if (!T.has(k)) return [Y.has(k) && N.has(k) ? gez(undefined, Y.get(k), N.get(k)) : (Y.get(k) ?? N.get(k))];
          if (Y.has(k) && N.has(k)) return [gez(T.get(k), Y.get(k), N.get(k))];
          // Bir taraf sildi: öteki dokunmadıysa silinir, değiştirdiyse değişiklik kaybolmaz.
          const kalan = Y.get(k) ?? N.get(k);
          if (kalan === undefined || js(kalan) === js(T.get(k))) return [];
          cakisma++;
          return [kalan];
        });
      }
    }
    cakisma++;
    return y;
  };
  return { deger: gez(temel, yerel, yeni), cakisma };
}

/** Kendi kaydımız kabul edildikten sonra: sunucu boşluğu kırpmış, sayıyı çevirmiş ya da yeni maddeye kimlik vermiş olabilir.
 * Bu başkasının değişikliği değildir, sunucudaki esas alınır. Yalnız gönderdikten sonra elde değişen yer korunur. */
export function kayittanSonra<T>(gonderilen: T, yerel: T, yeni: T): T {
  const gez = (g: any, y: any, n: any): any => {
    if (js(y) === js(g)) return n;
    if (Array.isArray(g) && Array.isArray(y) && Array.isArray(n)) {
      if (g.length !== n.length) return ucluBirlestir(g, y, n).deger;
      if (g.length === y.length) return y.map((x, i) => gez(g[i], x, n[i]));
      // Yoldayken satır eklendi ya da silindi: sunucunun satırları gönderilenle aynı sıradadır. Kimliği orada verilen satır "başkasının
      // eklediği" sanılmaz; yoldayken silinen geri gelmez.
      return y.map((x) => {
        const ayni = g.findIndex((v) => js(v) === js(x));
        const i = ayni < 0 && kimlik(x) !== null ? g.findIndex((v) => kimlik(v) === kimlik(x)) : ayni;
        return i < 0 ? x : gez(g[i], x, n[i]);
      });
    }
    if (nesne(g) && nesne(y) && nesne(n)) {
      const c: Record<string, unknown> = {};
      for (const k of new Set([...Object.keys(n), ...Object.keys(y)])) {
        const v = gez(g[k], y[k], n[k]);
        if (v !== undefined) c[k] = v;
      }
      return c;
    }
    return y;
  };
  return gez(gonderilen, yerel, yeni);
}
