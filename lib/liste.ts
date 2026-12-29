// Öneriler listesinin süzgeci ve arşiv hesabı (saf işlevler; ekran ve testler aynısını kullanır).
import { aramaKatla } from "./baslik";
import { CLOSED, overdueDays, trGunuIso, waiting, type Proposal, type State } from "./model";

export type ListeSuzgec = {
  search?: string;
  status?: string;
  unit?: string;
  op?: string;
  dept?: string;
  dir?: string;
  author?: string;
  owner?: string;
  cat?: string;
  loc?: string;
  from?: string;
  to?: string;
  tab?: string;
};
/** Kaydın aranan metni katlanmış olarak saklanır: her harfte bütün listeyi yeniden katlamak 100.000 öneride 3 sn sürüyordu. */
const aranir = new WeakMap<Proposal, { yazar: string; sorumlu: string; m: string }>();
const aramaMetni = (p: Proposal, who: (id: string) => string) => {
  const yazar = who(p.author), sorumlu = who(p.owner);
  const x = aranir.get(p);
  if (x && x.yazar === yazar && x.sorumlu === sorumlu) return x.m;
  const m = aramaKatla([p.title, p.id, p.legacyNo || "", yazar, sorumlu, p.operation, p.category, p.location || ""].join(" "));
  aranir.set(p, { yazar, sorumlu, m });
  return m;
};
export const listeSuz = (f: ListeSuzgec, me: string | undefined, who: (id: string) => string) => {
  const aranan = f.search ? aramaKatla(f.search) : "";
  return (p: Proposal) =>
    (f.tab !== "mine" || p.author === me || (p.coAuthors || []).includes(me || "")) &&
    (f.tab !== "reviewed" ||
      (p.author !== me && (p.evaluator === me || p.history.some((h) => h.actor === me)))) &&
    (!f.search ||
      // Arama: başlık, numara, öneren, sorumlu, operasyon, alan ve yer.
      aramaMetni(p, who).includes(aranan)) &&
    (!f.status ||
      (f.status === "__late" ? overdueDays(p) > 0 : f.status === "__imported" ? !!p.legacyNo : p.status === f.status)) &&
    (!f.unit || waiting(p).includes(f.unit)) &&
    (!f.op || p.operation === f.op) &&
    (!f.dept || p.department === f.dept) &&
    (!f.dir || p.directorate === f.dir) &&
    (!f.author || p.author === f.author) &&
    (!f.owner || (p.owner === f.owner && !CLOSED.includes(p.status))) &&
    (!f.cat || p.category === f.cat) &&
    (!f.loc || (p.location || "") === f.loc) &&
    // Tarih aralığı Türkiye gününe göre (K1): 00:00-03:00 arası girilen öneri o günündür, önceki günün değil.
    (!f.from || trGunuIso(p.created) >= f.from) &&
    (!f.to || trGunuIso(p.created) <= f.to);
};

/** Öneri arşivde mi: kapanmış ve sınırdan eski (sunucudaki tanımın aynısı, lib/veri/arsiv.ts). Arşivdeki kayıt indirilmiş
 * olsa da sayılara özetten girer; iki kez sayılmaz. */
export const arsivde = (p: Pick<Proposal, "status" | "created">, sinir?: string) =>
  !!sinir && CLOSED.includes(p.status) && p.created < sinir;

/** Süzgecin /api/arsiv sorgusu; arşivde karşılığı olamayacak süzgeçte null (birim bekleyen, geciken, açık işin sorumlusu). */
export function arsivSorgusu(f: ListeSuzgec): string | null {
  if (f.unit || f.owner || f.status === "__late" || (f.status && f.status !== "__imported" && !CLOSED.includes(f.status))) return null;
  const q = new URLSearchParams();
  const koy = (k: string, v?: string) => v && q.set(k, v);
  koy("ara", f.search?.trim());
  koy("durum", f.status);
  koy("bolum", f.op);
  koy("departman", f.dept);
  koy("mudurluk", f.dir);
  koy("oneren", f.author);
  koy("alan", f.cat);
  koy("lokasyon", f.loc);
  koy("bas", f.from);
  koy("bit", f.to);
  koy("kapsam", f.tab === "all" ? "" : f.tab);
  return q.toString();
}

/** İndirilen eski kayıtları listeye işler: tamamı elde olan kaydın yerine kısası geçmez. */
export function arsivEkle<S extends Pick<State, "proposals">>(s: S, gelen: Proposal[]): S {
  const var_ = new Map(s.proposals.map((p) => [p.id, p]));
  const yeni = gelen.filter((p) => !var_.has(p.id));
  return yeni.length ? { ...s, proposals: [...s.proposals, ...yeni] } : s;
}
/** Ayrıntıyla gelen ödüller listeye eklenir; elde olan kaydın yerine yenisi geçer. */
export const odulEkle = <R extends { id: string }>(var_: R[] | undefined, gelen: R[] = []): R[] => {
  const yeni = new Map(gelen.map((r) => [r.id, r]));
  return [...(var_ || []).filter((r) => !yeni.has(r.id)), ...gelen];
};
