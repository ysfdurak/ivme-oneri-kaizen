// Büyük ve çeşitli İvme test verisi (yalnızca yerel deneme için).
// Süreç komutlarıyla (applyCommand) gerçekçi geçmiş oluşturur: 49 kullanıcı, 6 müdürlük, 9 operasyon, 300 öneri,
// her durumda kayıt, yorumlar, retler, geciken aksiyonlar, aynı isimli kişiler ve işleri üzerinde kalmış pasif bir kullanıcı.
// Çalıştırma: bkz. scripts/test-verisi/README.md
import { zamanla } from "./zaman";
import { applyCommand } from "../../lib/workflow";
import {
  STAGES,
  REJECT_REASONS,
  NOT_IMPLEMENTED_REASONS,
} from "../../lib/model";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const __dirname = dirname(fileURLToPath(import.meta.url));
import { DEFAULT_REWARD_SETTINGS } from "../../lib/rewards";
import { VERI_EN, FIRST_EN, LAST_EN, LISTS_EN, SCORING_EN, REWARD_LABELS_EN } from "./veri-en";
import { DEFAULT_LISTS } from "../../lib/definitions";
import { CATALOG, LONG_ENTRY, ACTIONS_EN, type Entry } from "./katalog";
import { EK, EK_EN } from "./katalog-ek";
import { destekBirimi, talepOnEki } from "./destek";
// IVME_DIL=en: İngilizce canlı demo verisi (lib/vitrin/en). Veri metinleri İngilizce, sistem kodları Türkçe kalır.
const EN = process.env.IVME_DIL === "en";
const L = (x: string) => (EN ? (VERI_EN[x] ?? ACTIONS_EN[x] ?? EK_EN[x] ?? x) : x);
const B = (x: [string, string]) => (EN ? x[1] : x[0]);
/**
 * Geçmiş kayıt üretimi: yeni aksiyonun hedef tarihi bugünden önce olamaz (19 Aralık 2026 kararı), ama üretici eski
 * öneri aktarımı gibi geçmişi yazar. "Bugün" bu çağrı süresince 2026-08-01'e alınır (yalnız bu yerel betikte).
 */
function gecmisGunde<T>(f: () => T): T {
  const gercek = Date.now;
  Date.now = () => Date.parse("2026-08-01T09:00:00Z");
  try {
    return f();
  } finally {
    Date.now = gercek;
  }
}
let seed = 42;
const rnd = () =>
  (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

const DIRS: Record<string, string[]> = {
  [L("Lojistik Müdürlüğü")]: [
    L("Depo Operasyonları"),
    L("Taşıma ve Dağıtım"),
    L("Lojistik Planlama"),
  ],
  [L("Üretim Müdürlüğü")]: [L("Montaj"), L("Kalite Kontrol"), L("Bakım Onarım")],
  [L("Satın Alma ve Tedarik Zinciri Müdürlüğü")]: [
    L("Satın Alma"),
    L("Tedarikçi Geliştirme"),
  ],
  [L("Bilgi Teknolojileri Müdürlüğü")]: [L("Bilgi Teknolojileri")],
  [L("Teknik İşler Müdürlüğü")]: [L("Teknik İşler")],
  [L("Süreç Geliştirme Müdürlüğü")]: [L("Süreç Geliştirme")],
  [L("İnsan Kaynakları Müdürlüğü")]: [L("İnsan Kaynakları")],
};
const firstTr = [
  "Ahmet",
  "Ayşe",
  "Mehmet",
  "Fatma",
  "Mustafa",
  "Zeynep",
  "Ali",
  "Elif",
  "Hüseyin",
  "Emine",
  "Hasan",
  "Merve",
  "İbrahim",
  "Büşra",
  "Osman",
  "Gülşen",
  "Kemal",
  "Şeyma",
  "Murat",
  "Özge",
  "Çağrı",
  "Ümran",
  "Ercan",
  "Tuğba",
  "Serkan",
  "Ebru",
  "Yasin",
  "Sibel",
  "Oğuz",
  "Derya",
];
const lastTr = [
  "Yılmaz",
  "Kaya",
  "Demir",
  "Şahin",
  "Çelik",
  "Yıldız",
  "Yıldırım",
  "Öztürk",
  "Aydın",
  "Özdemir",
  "Arslan",
  "Doğan",
  "Kılıç",
  "Aslan",
  "Çetin",
  "Kara",
  "Koç",
  "Kurt",
  "Özkan",
  "Şimşek",
];
const first = EN ? FIRST_EN : firstTr;
const last = EN ? LAST_EN : lastTr;
type U = any;
const users: U[] = [];
let n = 0;
const mk = (
  role: string,
  dir: string,
  dept: string,
  manager = "",
  id?: string,
) => {
  const name = pick(first) + " " + pick(last);
  const u = {
    id: id || "u" + ++n,
    username: id || "k" + n,
    name,
    department: dept,
    directorate: dir,
    role,
    manager,
    active: 1,
  };
  users.push(u);
  return u;
};
const admin = mk(
  "admin",
  L("Süreç Geliştirme Müdürlüğü"),
  L("Süreç Geliştirme"),
  "",
  "admin",
);
// Herkese açık demoda yönetici gerçek bir kişi adı taşımaz.
admin.name = EN ? "Alex Morgan" : process.env.IVME_CIKTI ? "Deniz Aktaş" : "Yusuf Durak";
const managers: Record<string, U> = {};
for (const dir of Object.keys(DIRS))
  managers[dir] = mk("manager", dir, DIRS[dir][0] + L(" Yönetimi"));
admin.manager = managers[L("Süreç Geliştirme Müdürlüğü")].id;
const OPS: Record<string, string> = {
  [L("Mal Kabul")]: L("Lojistik Müdürlüğü"),
  [L("Depolama")]: L("Lojistik Müdürlüğü"),
  [L("Toplama")]: L("Lojistik Müdürlüğü"),
  [L("Sevkiyat")]: L("Lojistik Müdürlüğü"),
  [L("Nakliye")]: L("Lojistik Müdürlüğü"),
  [L("Montaj Hattı")]: L("Üretim Müdürlüğü"),
  [L("Kalite Kontrol")]: L("Üretim Müdürlüğü"),
  [L("Bakım")]: L("Üretim Müdürlüğü"),
  [L("Satın Alma")]: L("Satın Alma ve Tedarik Zinciri Müdürlüğü"),
};
/** Birime göre gerçekçi konumlar (örnek veri). Satın Alma ofis işi: konum boş kalır. */
const LOCATIONS_BY_OP: Record<string, string[]> = {
  [L("Mal Kabul")]: [L("Rampa 3")],
  [L("Depolama")]: [L("A blok raf 12-18"), L("Şarj alanı")],
  [L("Toplama")]: [L("A blok raf 12-18")],
  [L("Sevkiyat")]: [L("Sevkiyat sahası"), L("Rampa 3")],
  [L("Nakliye")]: [L("Sevkiyat sahası")],
  [L("Montaj Hattı")]: [L("Hat 2")],
  [L("Kalite Kontrol")]: [L("Kalite giriş masası")],
  [L("Bakım")]: [L("Hat 2"), L("Şarj alanı")],
  [L("Satın Alma")]: [""],
};
const byRole: Record<string, U[]> = {};
const add = (r: string, u: U) => ((byRole[r] ||= []).push(u), u);
// Değerlendiriciler: her müdürlükte ön değerlendirici. Bölüm sorumluları Süreç Geliştirme'dedir; iyileştirmelerin
// çoğu sistemsel olduğu için öneriyi değerlendiren, aksiyonu planlayan ve kazancı giren aynı süreç geliştirmecidir
// (kör test, saha 18.12.2026). Aksiyonlar sahadaki çalışanlara atanır.
for (const dir of [
  L("Lojistik Müdürlüğü"),
  L("Üretim Müdürlüğü"),
  L("Satın Alma ve Tedarik Zinciri Müdürlüğü"),
]) {
  add(
    "pre:" + dir,
    mk("pre", dir, DIRS[dir][DIRS[dir].length - 1], managers[dir].id),
  );
}
// Süreç geliştirmeciler bağlı oldukları operasyon müdürüne raporlar (kullanıcı, 18.12.2026): kazancı süreç geliştirmeci
// girer, operasyon müdürü onaylar; dört göz iki ayrı kişi, fayda da onu kendi rakamlarında görecek müdürde.
const SG_BIRIM: Record<string, string> = {
  [L("Lojistik Müdürlüğü")]: L("Lojistik Süreç Geliştirme"),
  [L("Üretim Müdürlüğü")]: L("Üretim Süreç Geliştirme"),
  [L("Satın Alma ve Tedarik Zinciri Müdürlüğü")]: L("Tedarik Süreç Geliştirme"),
};
const bolumSorumlusu = (dir: string) =>
  add("operation:" + dir, mk("operation", dir, SG_BIRIM[dir], managers[dir].id));
const sg1 = bolumSorumlusu(L("Lojistik Müdürlüğü"));
const sg2 = bolumSorumlusu(L("Lojistik Müdürlüğü"));
const sg3 = bolumSorumlusu(L("Üretim Müdürlüğü"));
const sg4 = bolumSorumlusu(L("Üretim Müdürlüğü"));
const sg5 = bolumSorumlusu(L("Satın Alma ve Tedarik Zinciri Müdürlüğü"));
// Bölüm → sorumlu süreç geliştirmeci. sg4 (Bakım) demo sonunda işten ayrılır: açık işleri üzerinde kalan uç durum.
const SORUMLU: Record<string, U> = {
  [L("Mal Kabul")]: sg1,
  [L("Depolama")]: sg1,
  [L("Toplama")]: sg1,
  [L("Sevkiyat")]: sg2,
  [L("Nakliye")]: sg2,
  [L("Montaj Hattı")]: sg3,
  [L("Kalite Kontrol")]: sg3,
  [L("Bakım")]: sg4,
  [L("Satın Alma")]: sg5,
};
const score = add(
  "score",
  mk(
    "score",
    L("Süreç Geliştirme Müdürlüğü"),
    L("Süreç Geliştirme"),
    managers[L("Süreç Geliştirme Müdürlüğü")].id,
  ),
);
mk(
  "support",
  L("Bilgi Teknolojileri Müdürlüğü"),
  L("Bilgi Teknolojileri"),
  managers[L("Bilgi Teknolojileri Müdürlüğü")].id,
  "it",
);
mk(
  "support",
  L("Teknik İşler Müdürlüğü"),
  L("Teknik İşler"),
  managers[L("Teknik İşler Müdürlüğü")].id,
  "teknik",
);
// Ödül sorumlusu (İK): puanlanan önerilerin ödül kararını verir.
mk(
  "reward",
  L("İnsan Kaynakları Müdürlüğü"),
  L("İnsan Kaynakları"),
  managers[L("İnsan Kaynakları Müdürlüğü")].id,
  "ik",
);
const employees: U[] = [];
for (let i = 0; i < 26; i++) {
  const dir = pick([
    L("Lojistik Müdürlüğü"),
    L("Lojistik Müdürlüğü"),
    L("Üretim Müdürlüğü"),
    L("Üretim Müdürlüğü"),
    L("Satın Alma ve Tedarik Zinciri Müdürlüğü"),
  ]);
  employees.push(mk("employee", dir, pick(DIRS[dir]), managers[dir].id));
}
// Ekip lideri ve bilgisayarı olmayan ekibi (kör test, saha 18.12.2026): lider ekibi adına öneri girebilir.
// Adları sabittir ki demo rehberi ve testler aynı kişiyi bulsun; rastgele sıra bozulmasın diye mk() kullanılmaz.
{
  const ekipAd = EN
    ? ["Ryan Cooper", "Grace Hill", "Noah Turner", "Ella Brooks"]
    : ["Kerem Ateş", "Sinan Uçar", "Hatice Polat", "Barış Ekinci"];
  const dir = L("Lojistik Müdürlüğü");
  ["ekip", "ekip1", "ekip2", "ekip3"].forEach((id, i) =>
    users.push({
      id,
      username: id === "ekip" ? "ekip.lideri" : id,
      name: ekipAd[i],
      department: L("Depo Operasyonları"),
      directorate: dir,
      role: "employee",
      manager: id === "ekip" ? managers[dir].id : "ekip",
      active: 1,
    }),
  );
}
employees[0].id = "calisan";
employees[0].username = "calisan";
// kullanıcı adları sabit: admin, calisan, on.lojistik, op.lojistik1, mudur.lojistik
byRole["pre:" + L("Lojistik Müdürlüğü")][0].username = "on.lojistik";
sg1.username = "op.lojistik";
managers[L("Lojistik Müdürlüğü")].username = "mudur.lojistik";
managers[L("Üretim Müdürlüğü")].username = "mudur.uretim";
// Direktör ve genel müdür: unvan birimi "directorate" alanında tutulur.
const director = mk(
  "director",
  L("Operasyon Direktörlüğü"),
  L("Operasyon Direktörlüğü"),
  "",
  "direktor",
);
const gmUser = mk("gm", L("Genel Müdürlük"), L("Genel Müdürlük"), "", "genelmudur");
managers[L("Lojistik Müdürlüğü")].manager = director.id;
managers[L("Üretim Müdürlüğü")].manager = director.id;
director.manager = gmUser.id;

// Ortak demo evreni (ysfdurak.com/sablonlar/evren, kopya lib/evren/evren.json): her kullanıcı evrendeki bir kişidir.
// Rastgele adlar üretilip sonra evren kişisiyle değiştirilir; böylece rnd() sırası, dolayısıyla öneri verisi değişmez.
// Rol → kişi sabit; çalışanlar biriminin havuzundan sırayla alınır. Havuz yetmezse üretim durur (sessiz tekrar yok).
{
  const evren = JSON.parse(readFileSync(resolve(__dirname, "../../lib/evren/evren.json"), "utf8"));
  const K: Record<string, any> = Object.fromEntries(evren.kisiler.map((k: any) => [k.kod, k]));
  const ata = (u: U, kod: string) => {
    if (!K[kod]) throw new Error("evrende yok: " + kod);
    u.name = EN ? K[kod].ad_en : K[kod].ad;
  };
  const M = (d: string) => managers[L(d)];
  ata(M("Lojistik Müdürlüğü"), "K-NBOZKURT");
  ata(M("Üretim Müdürlüğü"), "K-TGUNDOGDU");
  ata(M("Satın Alma ve Tedarik Zinciri Müdürlüğü"), "K-GSAHIN");
  ata(M("Bilgi Teknolojileri Müdürlüğü"), "K-ACELIK");
  ata(M("Teknik İşler Müdürlüğü"), "K-EYILDIRIM");
  ata(M("Süreç Geliştirme Müdürlüğü"), "K-AOZEN");
  ata(M("İnsan Kaynakları Müdürlüğü"), "K-HASYILDIZ");
  ata(byRole["pre:" + L("Lojistik Müdürlüğü")][0], "K-OKILINC");
  ata(byRole["pre:" + L("Üretim Müdürlüğü")][0], "K-LSARI");
  ata(byRole["pre:" + L("Satın Alma ve Tedarik Zinciri Müdürlüğü")][0], "K-KDURMUS");
  ata(sg1, "K-BKOSE");
  ata(sg2, "K-IYAMAN");
  ata(sg3, "K-CAKIN");
  ata(sg4, "K-TBULUT");
  ata(sg5, "K-EAYDIN");
  ata(score, "K-GTUNA");
  ata(users.find((u) => u.id === "it"), "K-DAKSOY");
  ata(users.find((u) => u.id === "teknik"), "K-SAYDIN");
  ata(users.find((u) => u.id === "ik"), "K-MCETIN");
  ata(director, "K-ZYILDIRIM");
  ata(gmUser, "K-LAKSU");
  ["K-KATES", "K-SUCAR", "K-HPOLAT2", "K-BEKINCI"].forEach((kod, i) => ata(users.find((u) => u.id === ["ekip", "ekip1", "ekip2", "ekip3"][i]), kod));
  // Herkese açık demoda yönetici Gebze süreç geliştirmecisidir; yerel denemede kullanıcının kendi adı kalır.
  if (EN || process.env.IVME_CIKTI) ata(admin, "K-DAKTAS");
  const HAVUZ: Record<string, string[]> = {
    [L("Depo Operasyonları")]: ["K-P04", "K-P01", "K-P16", "K-P10", "K-P05", "K-P02", "K-P17", "K-P11", "K-P06", "K-P03", "K-P18", "K-P12"],
    [L("Taşıma ve Dağıtım")]: ["K-P13", "K-P14", "K-P15", "K-T01", "K-T02", "K-MDURU"],
    [L("Lojistik Planlama")]: ["K-GBAYKAL"],
    [L("Montaj")]: ["K-F01", "K-F02", "K-F03", "K-F04", "K-YKORKMAZ"],
    [L("Kalite Kontrol")]: ["K-F05", "K-F06", "K-F07", "K-F08", "K-F09", "K-F10", "K-F11", "K-NUYSAL"],
    [L("Bakım Onarım")]: ["K-F12", "K-F13", "K-F14", "K-F15", "K-F16", "K-F17", "K-F18", "K-SDURMAZ"],
    [L("Satın Alma")]: ["K-ADEMIRCI", "K-BTOK", "K-GSOYLU"],
    [L("Tedarikçi Geliştirme")]: ["K-CYUCE", "K-DORAL", "K-FKARTAL", "K-EBAS"],
  };
  for (const e of employees) {
    const kod = HAVUZ[e.department]?.shift();
    if (!kod) throw new Error("evren havuzu bitti: " + e.department);
    ata(e, kod);
  }
}
const matrix = Object.entries(OPS).map(([operation, dir]) => ({
  operation,
  pre: byRole["pre:" + dir][0].id,
  operationOwner: SORUMLU[operation].id,
  // Kazancı, öneriyi değerlendiren bölüm sorumlusu girer (giriş onun onayı sayılır).
  gain: SORUMLU[operation].id,
  score: score.id,
  directorate: dir,
}));
const s: any = {
  operations: Object.keys(OPS),
  matrix,
  audit: [],
  proposals: [],
  units: ["IT", L("Teknik İşler"), L("Saha Operasyonu"), L("Satın Alma")],
  settings: {
    disabledReports: [],
    // Ödül kuralları örnek değerlerle açık: puanlanan önerilerde İK'ya ödül kaydı düşer.
    rewards: {
      ...DEFAULT_REWARD_SETTINGS,
      enabled: true,
      rules: DEFAULT_REWARD_SETTINGS.rules.map((r) => ({ ...r, label: EN ? REWARD_LABELS_EN[r.label] || r.label : r.label })),
    },
    // İngilizce demoda listeler ve puan kriterleri İngilizce adlarla kaydedilir (kilitli maddeler Türkçe kod).
    ...(EN
      ? {
          lists: Object.fromEntries(
            Object.entries(LISTS_EN).map(([key, names]) => [
              key,
              names.map((name, i) => {
                const base = (DEFAULT_LISTS as any)[key][i];
                return { ...(base || {}), id: base?.id || "m" + i, name, active: true };
              }),
            ]),
          ),
          scoring: SCORING_EN,
        }
      : {}),
    locations: [
      L("A blok raf 12-18"),
      L("Hat 2"),
      L("Kalite giriş masası"),
      L("Rampa 3"),
      L("Sevkiyat sahası"),
      L("Şarj alanı"),
    ],
    // Hiyerarşi: Departman → Müdürlük → Direktörlük → Genel Müdürlük (üst iki seviye açık).
    org: {
      departments: Object.entries(DIRS).flatMap(([dir, depts]) =>
        [...depts, ...(SG_BIRIM[dir] ? [SG_BIRIM[dir]] : []), depts[0] + L(" Yönetimi")].map((name) => ({
          name,
          directorate: dir,
        })),
      ),
      directorates: Object.keys(DIRS).map((name) => ({
        name,
        division: [L("Lojistik Müdürlüğü"), L("Üretim Müdürlüğü")].includes(name)
          ? L("Operasyon Direktörlüğü")
          : L("Destek Hizmetleri Direktörlüğü"),
      })),
      divisions: [
        { name: L("Operasyon Direktörlüğü"), group: L("Genel Müdürlük") },
        { name: L("Destek Hizmetleri Direktörlüğü"), group: L("Genel Müdürlük") },
      ],
      groups: [L("Genel Müdürlük")],
      levels: { division: true, group: true },
    },
  },
};
const get = (id: string) => users.find((u) => u.id === id);
const call = (b: any, u: U) => applyCommand(s, b, u, users);
// Her bölümün öneri kataloğu (katalog.ts): başlık, sınıf, sorun, çözüm, fayda ve kazanç ölçümü birbiriyle uyumlu.
// Kör test 18.12.2026: öneriler katalogdan geri koymadan çekilir; demo kadar öneri tekildir (önceden 120 öneride 31 başlık).
const POOL: [string, Entry][] = Object.entries(CATALOG).flatMap(([op, list]) =>
  [...list, ...(EK[op] || [])].map((en) => [L(op), en] as [string, Entry]),
);
// Kazanç hesabı: tutar ölçümden çıkar, açıklama aynı hesabı anlatır. İngilizce demo dolar kullanır (≈ 1/20).
const FX = EN ? 1 / 20 : 1;
const fmt = (v: number) =>
  EN ? v.toLocaleString("en-GB", { maximumFractionDigits: 2 }) : v.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const money = (v: number) => (EN ? "$" + fmt(v) : fmt(v) + " ₺");
const roundTo = (v: number) => (EN ? Math.round(v / 50) * 50 : Math.round(v / 500) * 500);
const gainOf = (en: Entry) => {
  const g = en.gain;
  if (g.kind === "soft")
    return { amount: 0, type: L(g.type), before: B(g.before), after: B(g.after), explanation: B(g.note), period: "Tek seferlik" };
  if (g.kind === "time") {
    const rate = 8 * FX;
    const saved = g.before - g.after;
    return {
      amount: roundTo(saved * 2 * 250 * rate),
      type: "Parasal",
      before: EN ? `${g.before} min per shift` : `Vardiya başına ${g.before} dk`,
      after: EN ? `${g.after} min per shift` : `Vardiya başına ${g.after} dk`,
      explanation: EN
        ? `${saved} min saved per shift × 2 shifts × 250 days × ${money(rate)}/min labour cost.`
        : `Vardiya başına ${saved} dk × 2 vardiya × 250 gün × ${money(rate)}/dk işçilik maliyeti.`,
      period: "Yıllık",
    };
  }
  if (g.kind === "error") {
    const cost = g.cost * FX;
    const d = g.before - g.after;
    return {
      amount: roundTo(d * 12 * cost),
      type: "Parasal",
      before: EN ? `${g.before} error${g.before === 1 ? "" : "s"} a month` : `Ayda ${g.before} hata`,
      after: EN ? `${g.after} error${g.after === 1 ? "" : "s"} a month` : `Ayda ${g.after} hata`,
      explanation: EN
        ? `${d} fewer errors a month × 12 months × ${money(cost)} average cost per error.`
        : `Ayda ${d} hata daha az × 12 ay × hata başına ortalama ${money(cost)}.`,
      period: "Yıllık",
    };
  }
  const price = g.price * FX;
  const d = g.before - g.after;
  const unit = B(g.unit);
  // Enerji tasarrufu aylık faturada izlenir: kazanç dönemi "Aylık" girilir (ilk yıl = aylık × 12).
  if (g.unit[0] === "kWh") {
    const ay = roundTo(d * price);
    return {
      amount: ay,
      type: "Parasal",
      before: EN ? `${fmt(g.before)} kWh a month` : `Ayda ${fmt(g.before)} kWh`,
      after: EN ? `${fmt(g.after)} kWh a month` : `Ayda ${fmt(g.after)} kWh`,
      explanation: EN
        ? `${fmt(d)} kWh less a month × ${money(price)} per unit = ${money(ay)} a month (monthly gain; first year ${money(ay * 12)}).`
        : `Ayda ${fmt(d)} kWh daha az × birim başına ${money(price)} = ayda ${money(ay)} (aylık kazanç; ilk yıl ${money(ay * 12)}).`,
      period: "Aylık",
    };
  }
  return {
    amount: roundTo(d * 12 * price),
    type: "Parasal",
    before: EN ? `${fmt(g.before)} ${unit} a month` : `Ayda ${fmt(g.before)} ${unit}`,
    after: EN ? `${fmt(g.after)} ${unit} a month` : `Ayda ${fmt(g.after)} ${unit}`,
    explanation: EN
      ? `${fmt(d)} ${unit} saved a month × 12 months × ${money(price)} per unit.`
      : `Ayda ${fmt(d)} ${unit} daha az × 12 ay × birim başına ${money(price)}.`,
    period: "Yıllık",
  };
};
// hedef durum dağılımı. IVME_OLCEK=0.4 gibi bir değerle daha küçük veri üretilir (canlı demo için).
const SCALE = Number(process.env.IVME_OLCEK || 1);
const fill = (n: number, v: string) =>
  Array(Math.max(1, Math.round(n * SCALE))).fill(v);
const targets = [
  ...fill(28, STAGES[0]),
  ...fill(30, STAGES[1]),
  ...fill(22, STAGES[2]),
  ...fill(55, STAGES[3]),
  ...fill(16, STAGES[4]),
  ...fill(12, STAGES[5]),
  ...fill(10, STAGES[6]),
  ...fill(70, STAGES[7]),
  ...fill(12, "Revizyon bekliyor"),
  ...fill(5, "Kazanç düzeltmesi bekliyor"),
  ...fill(32, "Reddedildi"),
  ...fill(8, "İptal edildi"),
];
const smallPng =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
targets.sort(() => rnd() - 0.5);
// Uzun başlıklı örnek (arayüzde taşma denemesi) bir kez, Sevkiyat bölümünde. Diğerleri karıştırılmış havuzdan sırayla
// çekilir; havuz biterse (yalnız tam ölçekli yük verisinde) yeniden karıştırılır.
let pool: [string, Entry][] = [];
const longAt = Math.floor(rnd() * targets.length);
let drawn = 0;
for (const target of targets) {
  const long = drawn++ === longAt;
  if (!long && !pool.length) pool = [...POOL].sort(() => rnd() - 0.5);
  const [op, entry]: [string, Entry] = long ? [L("Sevkiyat"), LONG_ENTRY] : pool.pop()!;
  const author =
    rnd() < 0.15 ? pick(Object.values(byRole).flat()) : pick(employees);
  const id = call(
    {
      action: "create",
      title: L(entry.title),
      problem: B(entry.problem),
      solution: B(entry.solution),
      operation: op,
      category: L(entry.category),
      attachments:
        rnd() < 0.2 ? [{ name: L("saha-fotografi.png"), data: smallPng }] : [],
      // Konum, önerinin birimine uyan yerlerden seçilir (Mal Kabul önerisi "Hat 2"de geçmez).
      // pick() her durumda bir kez rnd() çağırır; rastgele sıra eskisiyle aynı kalır.
      location:
        rnd() < 0.6
          ? pick(LOCATIONS_BY_OP[op] ?? [""])
          : "",
      expectedBenefit: rnd() < 0.5 ? B(entry.benefit) : "",
      coAuthors:
        rnd() < 0.15
          ? [pick(employees.filter((e) => e.id !== author.id)).id]
          : [],
    },
    author,
  )!;
  const p = s.proposals.find((x: any) => x.id === id);
  const as = (uid: string) => get(uid)!;
  try {
    if (target === STAGES[0]) continue;
    if (target === "Revizyon bekliyor") {
      call(
        {
          action: "revision",
          id,
          reason: pick([
            L("Fotoğraf ekleyin."),
            L("Hangi vardiyada olduğunu yazın."),
            L("Tahmini faydayı belirtin."),
          ]),
        },
        as(p.owner),
      );
      continue;
    }
    if (target === "Reddedildi" && rnd() < 0.5) {
      call(
        {
          action: "reject",
          id,
          reason: L("Ön değerlendirmede uygun bulunmadı."),
          reasonCode: pick(EN ? LISTS_EN.rejectReasons : REJECT_REASONS),
        },
        as(p.owner),
      );
      continue;
    }
    call(
      {
        action: "accept",
        notDuplicate: EN ? "Different location and scope." : "Farklı yer ve kapsam.",
        id,
        note: rnd() < 0.3 ? L("Saha ziyareti yapıldı, öneri yerinde.") : undefined,
      },
      as(p.owner),
    );
    if (target === STAGES[1]) continue;
    if (target === "Reddedildi") {
      call(
        {
          action: "reject",
          id,
          reason: L("Operasyon değerlendirmesinde uygun bulunmadı."),
          reasonCode: rnd() < 0.15 ? undefined : pick(EN ? LISTS_EN.rejectReasons : REJECT_REASONS),
        },
        as(p.owner),
      );
      continue;
    }
    if (rnd() < 0.3)
      call(
        {
          action: "comment",
          id,
          text: L("Bu öneri için hangi vardiyada ölçüm yapıldı?"),
        },
        as(p.owner),
      );
    if (rnd() < 0.2)
      call(
        {
          action: "comment",
          id,
          text: L("Sabah vardiyasında, 3 gün boyunca ölçtük."),
        },
        as(p.author),
      );
    call({ action: "accept", id }, as(p.owner));
    if (target === STAGES[2]) {
      continue;
    }
    const nAct = int(1, entry.actions.length);
    const sahadan = employees.filter((e) => e.directorate === OPS[op]);
    const actionOwners = sahadan.length ? sahadan : employees;
    for (let i = 0; i < nAct; i++)
      gecmisGunde(() => call(
        {
          action: "addAction",
          id,
          title: L(entry.actions[i]),
          owner: pick(actionOwners).id,
          due:
            "2026-" +
            String(int(8, 12)).padStart(2, "0") +
            "-" +
            String(int(1, 28)).padStart(2, "0"),
        },
        as(p.owner),
      ));
    if (target === "İptal edildi") {
      call({ action: "cancel", id, reason: L("Proje kapsamı değişti.") }, admin);
      continue;
    }
    if (target === STAGES[3]) {
      // İlk aksiyon açık kalır; hepsi kapanırsa öneri kazanç girişine geçer.
      for (const a of p.actions.slice(1))
        if (rnd() < 0.5)
          call(
            {
              action: "actionUpdate",
              id,
              itemId: a.id,
              status: "Tamamlandı",
            },
            as(p.owner),
          );
      if (rnd() < 0.35) {
        // Destek birimi açık kalan ilk aksiyonun içeriğinden gelir; uymayan aksiyonda destek beklenmez.
        const birim = destekBirimi(entry.actions[0]);
        const unit = birim ? (birim === "IT" ? "IT" : L(birim)) : "";
        if (unit) call({ action: "supportFlag", id, unit, selected: true }, as(p.owner));
        const item: any = (p.support || []).find(
          (x: any) => x.unit === unit && x.status === "Bekliyor",
        );
        if (item) {
          // Bekleme başlangıcı geçmişe çekilir; bir kısmına destek biriminin talep numarası yazılır.
          item.since = new Date(
            Date.now() - Math.floor(rnd() * 25 + 1) * 86400000,
          ).toISOString();
          if (rnd() < 0.6)
            call(
              {
                action: "supportTicket",
                id,
                itemId: item.id,
                ticket: talepOnEki(birim!, EN) + Math.floor(rnd() * 90000 + 10000),
              },
              as(p.owner),
            );
        }
      }
      continue;
    }
    // Örnek: uygulama aşamasında bir kısmı bir nedenle hayata geçemez ("Uygulanamadı" ile kapanır, kazanca gitmez).
    if (rnd() < 0.08) {
      if (p.actions[0])
        call(
          {
            action: "actionUpdate",
            id,
            itemId: p.actions[0].id,
            status: "Yapılamadı",
            reason: L("Tedarikçi malzemeyi sağlayamadı"),
          },
          as(p.owner),
        );
      call(
        {
          action: "finish",
          id,
          outcome: "notImplemented",
          reasonCode: pick((EN ? LISTS_EN.notImplementedReasons : NOT_IMPLEMENTED_REASONS).slice(0, 6)),
          reason: pick([
            L("Yatırım bütçesi gelecek yıla kaldı."),
            L("Saha denemesinde beklenen sonuç alınamadı."),
            L("Hat yerleşimi değiştiği için öneri geçersiz kaldı."),
          ]),
        },
        as(p.owner),
      );
      continue;
    }
    for (const a of p.actions)
      call(
        { action: "actionUpdate", id, itemId: a.id, status: "Tamamlandı" },
        as(p.owner),
      );
    if (target === STAGES[4]) continue;
    const g = gainOf(entry);
    call(
      {
        action: "gain",
        id,
        amount: g.amount,
        cost: roundTo(int(0, g.amount ? 16 : 6) * 500 * FX),
        period: g.period,
        type: g.type,
        before: g.before,
        after: g.after,
        explanation: g.explanation,
      },
      as(p.owner),
    );
    if (target === STAGES[5]) continue;
    if (target === "Kazanç düzeltmesi bekliyor") {
      call(
        { action: "gainReturn", id, reason: L("Hesaplama varsayımı eksik.") },
        as(p.owner),
      );
      continue;
    }
    call({ action: "gainApprove", id }, as(p.owner));
    if (p.status === STAGES[5])
      call({ action: "gainApprove", id }, as(p.owner)); // değerlendiriciden sonra müdürü
    if (target === STAGES[6]) continue;
    call(
      { action: "score", id, values: [int(2, 5), int(2, 5), int(1, 5)] },
      as(p.owner),
    );
  } catch (e: any) {
    console.error("hata", target, id, e.message);
  }
}
// Zaman çizelgesi: her öneriye son 200 gün içinde gerçekçi tarihler ver.
const DAY = 86400000,
  now = Date.now();
const dur: Record<string, [number, number]> = {
  [STAGES[0]]: [0.2, 9],
  [STAGES[1]]: [0.5, 14],
  [STAGES[2]]: [1, 12],
  [STAGES[3]]: [3, 70],
  [STAGES[4]]: [0.5, 15],
  [STAGES[5]]: [0.3, 8],
  [STAGES[6]]: [0.3, 8],
  "Revizyon bekliyor": [1, 20],
  "Kazanç düzeltmesi bekliyor": [1, 10],
};
for (const p of s.proposals) {
  const log = p.stageLog || [];
  const spans = log.map((l: any) => {
    const [a, b] = dur[l.stage] || [1, 5];
    return (a + rnd() ** 2 * (b - a)) * DAY;
  });
  const closed = ["Tamamlandı", "Reddedildi", "İptal edildi"].includes(
    p.status,
  );
  const [a, b] = dur[p.status] || [0, 0];
  const current = closed
    ? int(1, 60) * DAY
    : (a + rnd() ** 1.6 * (b - a) * (rnd() < 0.1 ? 3 : 1)) * DAY;
  const total = spans.reduce((x: number, y: number) => x + y, 0) + current;
  let t = now - total - rnd() * DAY;
  p.created = new Date(t).toISOString();
  const times = [t];
  log.forEach((l: any, i: number) => {
    l.from = new Date(t).toISOString();
    t += spans[i];
    l.to = new Date(t).toISOString();
    times.push(t);
  });
  p.stageAt = new Date(t).toISOString();
  // Aşama sınırlarını mesaiye çek, geçişleri kendi sınırına, diğer kayıtları önlerine yay (scripts/test-verisi/zaman.ts).
  zamanla(p, rnd, now);
  t = Date.parse(p.stageAt);
  (p.comments || []).forEach(
    (c: any) => (c.at = new Date(Math.min(now, t + DAY)).toISOString()),
  );
  if (p.gain?.approvedAt) p.gain.approvedAt = p.stageAt;
}
// bir kullanıcı ayrıldı: açık işleri üzerinde kalmış (uç durum)
const leaver = sg4;
leaver.active = 0;
s.proposals.sort((a: any, b: any) => b.created.localeCompare(a.created));
// Ödül örnekleri: bir kısmı İK tarafından onaylanmış, bir kısmı ödenmiş.
(s.rewards || []).forEach((r: any, i: number) => {
  if (i % 3 === 0) return;
  const ik = users.find((u: any) => u.id === "ik")!;
  call({ action: "rewardDecide", rewardId: r.id, decision: "approve" }, ik);
  if (i % 3 === 2)
    call(
      {
        action: "rewardPaid",
        rewardId: r.id,
        period: new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 7),
      },
      ik,
    );
});
// Kampanya ve anonim öneri örnekleri: son 45 günde verilen iş güvenliği önerileri kampanyaya bağlanır,
// ortak önereni olmayan önerilerin bir kısmı anonimdir.
const t0 = Date.now();
const d = (days: number) =>
  new Date(t0 + days * 86400000).toISOString().slice(0, 10);
s.settings = {
  ...(s.settings || {}),
  // İngilizce demo şirketi dolar kullanır; Türkçe kurulumda varsayılan Türk lirası (alan yok = ₺).
  ...(EN ? { currency: "$" } : {}),
  campaigns: [
    {
      id: "k-isg-ayi",
      title: L("İş güvenliği ayı"),
      description: L("Ramak kala ve ergonomi riskleri"),
      start: d(-45),
      end: d(10),
      category: L("İş güvenliği"),
      reward: L("En yüksek puanlı 3 öneri ay sonu toplantısında ödüllendirilir"),
    },
    {
      id: "k-ambalaj",
      title: L("Ambalaj israfı"),
      start: d(15),
      end: d(45),
      category: L("Maliyet"),
    },
  ],
};
for (const p of s.proposals) {
  if (
    p.category === L("İş güvenliği") &&
    p.created >= new Date(t0 - 45 * 86400000).toISOString()
  )
    p.campaign = "k-isg-ayi";
  if (!(p.coAuthors || []).length && rnd() < 0.08) p.anonymous = true;
}
// IVME_CIKTI verilirse (ör. lib/vitrin) dosyalar oraya yazılır; canlı demo verisi böyle üretilir.
const out = process.env.IVME_CIKTI
  ? pathToFileURL(resolve(process.env.IVME_CIKTI) + "/")
  : new URL("./", import.meta.url);
writeFileSync(
  new URL("state.json", out),
  JSON.stringify({ ...s, _builtAt: new Date().toISOString() }),
);
writeFileSync(new URL("users.json", out), JSON.stringify(users));
const count = (f: (p: any) => boolean) => s.proposals.filter(f).length;
console.log(
  "öneri",
  s.proposals.length,
  "kullanıcı",
  users.length,
  "boyut KB",
  Math.round(JSON.stringify(s).length / 1024),
);
console.log(
  "durumlar",
  Object.entries(
    s.proposals.reduce(
      (m: any, p: any) => ((m[p.status] = (m[p.status] || 0) + 1), m),
      {},
    ),
  ),
);
console.log(
  "ayrılan kullanıcıdaki açık öneri",
  count(
    (p) =>
      p.owner === leaver.id &&
      !["Tamamlandı", "Reddedildi", "İptal edildi"].includes(p.status),
  ),
);
