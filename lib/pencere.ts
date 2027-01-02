/* Açık pencere ve ayar taslağı, arka planda yenilenen kayıtla nasıl buluşur (1 Ocak 2027).
 *
 * Ekran 30 saniyede bir ve sekmeye dönünce yenilenir; açık pencere ise açıldığı andaki metni tutar. Kayıt yenilenmiş sürümle
 * gönderilince sunucu "bu öneri sen gördükten sonra değişti" (409) diyemiyor, eski metin yenisinin üzerine yazılıyordu.
 * Pencere artık açıldığı andaki kaydı taşır: dokunulmayan alan güncel kayıttan alınır, iki yerde değişen alan söylenir. */
import type { Proposal, State } from "./model";

const js = (x: unknown) => JSON.stringify(x ?? null);
const nesne = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

export const kazancTaslagi = (g?: any) => ({
  amount: g?.amount || "",
  period: g?.period || "Yıllık",
  type: g?.type || "Parasal",
  explanation: g?.explanation || "",
  costItems: g?.costItems || (g?.cost ? { material: g.cost } : {}),
});

/** Penceredeki dolu gelen alanların şu anki kayıttaki değeri. Boş açılan pencerede yoktur. */
export function pencereKaydi(tur: string, veri: any, s: State | null, id?: string | null): Record<string, any> | undefined {
  const p = s?.proposals.find((x) => x.id === id);
  const is = () => {
    const x: any = (veri.kind === "support" ? p?.support : p?.actions)?.find((a: any) => a.id === veri.itemId);
    return x && { title: x.title, owner: x.owner, due: x.due, description: x.description };
  };
  switch (tur) {
    case "editOwn":
      return p && { title: p.title, problem: p.problem, solution: p.solution };
    case "resubmit":
      return p && { problem: p.problem, solution: p.solution };
    case "correct":
      return p && { operation: p.operation, category: p.category };
    case "accept":
      return p && { proposalType: (p as any).proposalType || "" };
    case "spread":
      return p && { operations: (p as any).spread?.operations || [], note: (p as any).spread?.note || "" };
    case "gain":
    case "gainEdit":
      return p && kazancTaslagi(p.gain);
    case "editWork":
      return is();
    case "matrix":
      return s?.matrix.find((r) => r.operation === veri.operation) as any;
    case "leave":
      return s ? { from: s.settings?.leaves?.[veri.userId]?.from || "", to: s.settings?.leaves?.[veri.userId]?.to || "" } : undefined;
    case "org":
      return s ? { orgName: s.settings?.orgName || "" } : undefined;
    case "reports":
      return s ? { disabledReports: s.settings?.disabledReports || [] } : undefined;
  }
}

/** Önerinin tamamına bakılarak verilen kararlar: öneri arada değiştiyse kişi önce güncel hâlini görür. */
const KARAR = new Set(["accept", "reject", "revision", "forward", "duplicate", "safety", "safetyAck", "withdraw", "gainReturn", "gainCheck", "score", "finish", "cancel", "rollback", "transfer"]);
const IS_KARARI = new Set(["actionDone", "actionReopen"]);
/** Kararı etkileyen içeriğin izi: yorum ve geçmiş satırı kararı eskitmez. */
export function kararIzi(tur: string, veri: any, s: State | null, id?: string | null): string {
  const p = s?.proposals.find((x) => x.id === id);
  if (!p) return "";
  if (IS_KARARI.has(tur)) return js(p.actions.find((a) => a.id === veri.itemId));
  if (!KARAR.has(tur)) return "";
  const { comments: _c, history: _h, rev: _r, ord: _o, ...kalan } = p as Proposal & Record<string, unknown>;
  void [_c, _h, _r, _o];
  return js(kalan);
}

/** Birlikte anlam taşıyan alanlar tek alan sayılır: birinin tutarı ötekinin dönemiyle birleşirse yanlış kazanç çıkar. */
const GRUPLAR: Record<string, string[][]> = {
  gain: [["type", "amount", "period", "costItems"]],
  gainEdit: [["type", "amount", "period", "costItems"]],
  leave: [["from", "to"]],
};
/** Dokunulmayan alan güncel kayıttan gelir; iki yerde farklı değişen alan taslakta kalır ve adı döner. */
export function pencereBirlestir(tur: string, ilk: Record<string, any>, taslak: Record<string, any>, guncel: Record<string, any>) {
  const veri = { ...taslak },
    cakisan: string[] = [];
  const gruplu = new Set((GRUPLAR[tur] || []).flat());
  const alanlar = [...new Set([...Object.keys(ilk), ...Object.keys(guncel)])].filter((k) => !gruplu.has(k)).map((k) => [k]);
  for (const g of [...(GRUPLAR[tur] || []), ...alanlar]) {
    const ayni = (a: Record<string, any>, b: Record<string, any>) => g.every((k) => js(a[k]) === js(b[k]));
    if (ayni(taslak, ilk)) for (const k of g) veri[k] = guncel[k];
    // Seçim listesi: bir sekmenin eklediği, ötekinin çıkardığı birlikte geçerlidir.
    else if (g.every((k) => [ilk[k], taslak[k], guncel[k]].every(Array.isArray))) for (const k of g) veri[k] = ucluBirlestir(ilk[k], taslak[k], guncel[k]).deger;
    else if (!ayni(guncel, ilk) && !ayni(guncel, taslak)) cakisan.push(...g.filter((k) => js(guncel[k]) !== js(taslak[k])));
  }
  return { veri, cakisan };
}

const kimlik = (x: any): string | null =>
  typeof x === "string" ? x : nesne(x) ? ((["id", "key", "operation", "name", "title", "label"].map((k) => x[k]).find((v) => typeof v === "string" && v) as string) ?? null) : null;
/** Sunucunun saklarken değiştirdiği yazım: kenar boşluğu, sayıya çevirme, boş alanı atma. */
const sade = (x: any): any =>
  Array.isArray(x) ? x.map(sade) : nesne(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sade(x[k])]).filter(([, v]) => v !== undefined)) : x == null || x === "" ? undefined : String(x).trim();
/** Ekranda açılıp adı henüz yazılmamış satır (kimliği olabilir, kayıtta yoktur). */
const adsizSatir = (x: any) => kimlik(x) === null || (nesne(x) && typeof x.id === "string" && ["name", "title", "label"].some((k) => k in x) && !["name", "title", "label"].some((k) => x[k]));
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
      const kayitta = new Set(t.map(kimlik)); // kayıtlı satırın adı silindiyse o yine kimliğiyle eşlenir
      const adsizMi = (x: any) => adsizSatir(x) && !(kimlik(x) !== null && kayitta.has(kimlik(x)));
      const adsiz = y.filter(adsizMi);
      if (adsiz.length) {
        const c = gez(t, y.filter((x) => !adsizMi(x)), n) as any[];
        const C = harita(c);
        const eldeki = y.flatMap((x) => (adsizMi(x) ? [x] : C.has(kimlik(x)) ? [C.get(kimlik(x))] : []));
        // Sırayı öteki taraf değiştirdiyse onun sırası geçer; adsız satır, üstündeki satırın altında kalır (2 Ocak 2027: eski sıra
        // uyarısız geri yazılıyordu).
        const adli = eldeki.filter((x) => !adsizMi(x));
        if (c.filter((x) => adli.includes(x)).some((x, i) => x !== adli[i])) {
          const sonuc = [...c];
          eldeki.forEach((x, i) => adsizMi(x) && sonuc.splice(i ? sonuc.indexOf(eldeki[i - 1]) + 1 : 0, 0, x));
          return sonuc;
        }
        return [...eldeki, ...c.filter((x) => !eldeki.includes(x))];
      }
      const [T, Y, N] = [harita(t), harita(y), harita(n)];
      if (![T, Y, N].some((m, i) => m.has(null) || m.size !== [t, y, n][i].length)) {
        // Sıra elde değiştiyse eldeki, değişmediyse sunucudaki esas alınır; öteki tarafın eklediği sona gelir.
        const sira = js([...Y.keys()].filter((k) => T.has(k))) === js([...T.keys()].filter((k) => Y.has(k))) ? [...N.keys(), ...Y.keys()] : [...Y.keys(), ...N.keys()];
        return [...new Set(sira)].flatMap((k) => {
          // Kimliğini ekranın verdiği satır sunucuda da varsa kaydımız yazılmış, yanıtı kaybolmuştur: tek satırdır, sonradan
          // yazılan kalır. (Adla eşlenen satırı iki kişi ayrı ayrı eklemiş olabilir; o aşağıda karşılaştırılır.)
          if (!T.has(k) && Y.has(k) && N.has(k) && nesne(Y.get(k)) && Y.get(k).id === k) return [js(sade(Y.get(k))) === js(sade(N.get(k))) ? N.get(k) : { ...N.get(k), ...Y.get(k) }];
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
