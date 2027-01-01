// MCP araçları (yapay zekâ paketi). Saf fonksiyonlar: veritabanı ve ağdan bağımsız, test edilebilir.
//
// Kurallar:
//  - Araçlar web arayüzünün kullandığı çekirdeği kullanır: görme yetkisi canSee, anonimlik redactProposal,
//    gecikme overdueDays, destek beklemesi supportWaits, benzerlik findSimilarSafe. Kural kopyalanmaz.
//  - Model, kullanıcının web'de göremediği hiçbir kaydı göremez; anonim önerenin adı burada da gizlidir.
//  - Hepsi salt okumadır. Kabul, ret, devir gibi kararlar web'de kalır.
//  - Ekler (fotoğraf, PDF) modele gönderilmez; yalnız adları ve türleri.
import {
  ANON,
  CLOSED,
  STAGE_TARGET_DAYS,
  State,
  Proposal,
  DAY_COUNT,
  stageDays,
  canSee,
  overdueDays,
  redactProposal,
  endorseView,
  gainFigures,
  supportWaits,
  todayTR,
  raporGorur,
  trGunuIso,
} from "./model";
import { isLegacyScore, scoreGrade, scoringOf } from "./definitions";
import { findSimilarSafe } from "./similarity";
import { aramaKatla } from "./baslik";
import { gainCheckDue } from "./gain-check";
import { kurulumGunu } from "./saat-dilimi.mjs";

type Viewer = {
  id: string;
  role: string;
  directorate: string;
  department?: string;
  name?: string;
};
type U = {
  id: string;
  name: string;
  department: string;
  directorate: string;
  role: string;
  active?: number;
};

export type ToolDef = {
  name: string;
  title: string;
  description: string;
  inputSchema: any;
};

const LIMIT = 50;

export const MCP_TOOLS: ToolDef[] = [
  {
    name: "bekleyen_islerim",
    title: "Bekleyen işlerim",
    description:
      "Kullanıcının üzerindeki açık öneriler ve aksiyonlar: aşama, kaç gündür beklediği, hedef süre, gecikme ve destek birimi beklemesi (talep no). Günü gelen kazanç kontrolleri ayrı listelenir. Gecikenler önce gelir.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "oneri_detayi",
    title: "Öneri detayı",
    description:
      "Tek bir önerinin ayrıntısı: sorun, çözüm, aşama, sorumlu, aksiyonlar, destek beklemeleri, kazanç ve son hareketler. Yalnızca kullanıcının görme yetkisi olan öneriler.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Öneri numarası, ör. KZ-2026-0073" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "benzer_oneriler",
    title: "Benzer öneriler",
    description:
      "Kayıtlı bir öneriye (id) ya da yazılmakta olan bir metne benzeyen öneriler: numara, başlık, bölüm, durum, benzerlik puanı ve ortak kelimeler. Mükerrer kararını insan verir.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Kayıtlı öneri numarası" },
        baslik: { type: "string" },
        sorun: { type: "string" },
        cozum: { type: "string" },
        bolum: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "gecikenler",
    title: "Hedef süresini aşan öneriler",
    description:
      "Kullanıcının görebildiği öneriler arasında aşamasının hedef süresini aşanlar; sorumlu ve müdürlük kırılımıyla. Gecikme destek birimindeyse talep numarası da verilir.",
    inputSchema: {
      type: "object",
      properties: {
        en_az_gun: {
          type: "integer",
          minimum: 0,
          maximum: 365,
          description: "En az kaç gün gecikmiş olsun (varsayılan 0)",
        },
        mudurluk: { type: "string", description: "Yalnız bu müdürlük (ör. Lojistik Müdürlüğü; büyük/küçük harf ve kısaltma kabul edilir, eşleşmezse geçerli adlar döner)" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "kazanc_ozeti",
    title: "Onaylı kazanç özeti",
    description:
      "Kullanıcının görebildiği önerilerde onaylanmış kazançların özeti: dönem (tek seferlik/aylık/yıllık), tür ve bölüm kırılımı. Tür ve bölüm kırılımları ilk yıl kazancıyla (aylık × 12, yıllık, tek seferlik) toplanır. Tarih aralığı kazanç onay tarihine göredir.",
    inputSchema: {
      type: "object",
      properties: {
        baslangic: { type: "string", description: "YYYY-AA-GG" },
        bitis: { type: "string", description: "YYYY-AA-GG" },
        bolum: { type: "string", description: "Yalnız bu bölüm (ör. Mal Kabul; büyük/küçük harf ve kısaltma kabul edilir, eşleşmezse geçerli adlar döner)" },
      },
      additionalProperties: false,
    },
  },
];

export class ToolError extends Error {}

/** Rapor araçları: web'deki Raporlar ekranının karşılığı (kazanç kırılımı; gecikmelerin kişi ve müdürlük kırılımı).
 * Raporlar'ı görmeyen (çalışan) bunları listede görmez, çağırırsa yetki hatası alır (kullanıcı kararı 25 Aralık 2026;
 * lib/model.ts › raporGorur). Çalışanın kendi gecikmeleri `bekleyen_islerim`'de, gecikenler önce gelir. */
export const RAPOR_ARACLARI = ["kazanc_ozeti", "gecikenler"];
export const araclarOf = (viewer: { id: string; role: string }, users: U[]) =>
  raporGorur(viewer) ? MCP_TOOLS : MCP_TOOLS.filter((t) => !RAPOR_ARACLARI.includes(t.name));

export async function runTool(
  name: string,
  args: any,
  state: State,
  users: U[],
  viewer: Viewer,
) {
  const a = args && typeof args === "object" ? args : {};
  if (RAPOR_ARACLARI.includes(name) && !raporGorur(viewer))
    throw new ToolError("Bu rapor yetkinizde değil: Raporlar'ı yönetici ve bölüm sorumlusu görür.");
  const ctx = { users, matrix: state.matrix, org: state.settings?.org };
  const visible = state.proposals
    .filter((p) => canSee(p, viewer as any, ctx))
    .map((p) =>
      endorseView(redactProposal(p, viewer.id, users.find((x) => x.id === p.author)?.name), viewer.id),
    );
  const name_ = (id?: string) =>
    id === ANON
      ? "Anonim çalışan"
      : users.find((u) => u.id === id)?.name || "—";
  const dirOf = (id?: string) =>
    users.find((u) => u.id === id)?.directorate || "—";
  // Ad süzgeci (müdürlük, bölüm): model adı küçük harfle ya da kısaltarak verebilir ("lojistik"). Tam eşleşme
  // yoksa parça eşleşmesi; hiçbiri yoksa sessizce boş liste değil, geçerli adları söyleyen hata (MCP turu 4c:
  // "lojistik" ile 0 geciken dönüyordu, model "gecikme yok" diyordu).
  const adSuzgeci = (girdi: any, bilinen: string[], tur: "müdürlük" | "bölüm") => {
    if (girdi === undefined || girdi === null || String(girdi).trim() === "") return null;
    const adlar = [...new Set(bilinen.filter((b) => b && b !== "—"))].sort((x, y) => x.localeCompare(y, "tr"));
    const k = aramaKatla(girdi);
    const tam = adlar.filter((b) => aramaKatla(b) === k);
    const eslesen = tam.length ? tam : adlar.filter((b) => aramaKatla(b).includes(k));
    if (!eslesen.length)
      throw new ToolError(
        (tur === "müdürlük" ? "Bu adla eşleşen müdürlük yok: {0}. Geçerli adlar: {1}" : "Bu adla eşleşen bölüm yok: {0}. Geçerli adlar: {1}")
          .replace("{0}", String(girdi).slice(0, 80))
          .replace("{1}", adlar.join(", ") || "—"),
      );
    return new Set(eslesen);
  };
  const brief = (p: Proposal) => ({
    id: p.id,
    baslik: p.title,
    bolum: p.operation,
    durum: p.status,
    asamada_gun: stageDays(p.stageAt),
    hedef_gun: STAGE_TARGET_DAYS[p.status] ?? null,
    gun_sayimi: DAY_COUNT.mode === "is" ? "iş günü" : "takvim günü",
    gecikme_gun: overdueDays(p),
    sorumlu: name_(p.owner),
    destek_bekleyen: supportWaits(p).map((w) => ({
      birim: w.unit,
      talep_no: w.ticket || null,
      gun: w.days ?? null,
    })),
  });

  switch (name) {
    case "bekleyen_islerim": {
      const props = visible
        .filter((p) => p.owner === viewer.id && !CLOSED.includes(p.status))
        .map(brief);
      props.sort(
        (x, y) =>
          y.gecikme_gun - x.gecikme_gun || y.asamada_gun - x.asamada_gun,
      );
      const today = todayTR();
      const actions = visible.flatMap((p) =>
        CLOSED.includes(p.status)
          ? []
          : (p.actions || [])
              .filter(
                (x: any) =>
                  x.owner === viewer.id &&
                  !["Tamamlandı", "İptal edildi", "Yapılamadı"].includes(
                    x.status,
                  ),
              )
              .map((x: any) => ({
                oneri: p.id,
                oneri_baslik: p.title,
                aksiyon: x.title,
                hedef_tarih: x.due,
                kalan_gun: x.due
                  ? Math.round(
                      (Date.parse(x.due) - Date.parse(today)) / 86400000,
                    )
                  : null,
                durum: x.status,
              })),
      );
      actions.sort((x, y) => (x.kalan_gun ?? 999) - (y.kalan_gun ?? 999));
      const checks = visible.flatMap((p) => {
        const due = gainCheckDue(p, state, users);
        return due?.owner === viewer.id
          ? [{ oneri: p.id, baslik: p.title, tutar: p.gain.amount, donem: p.gain.period, kontrol_gunu: due.date }]
          : [];
      });
      return {
        oneriler: props.slice(0, LIMIT),
        aksiyonlar: actions.slice(0, LIMIT),
        kazanc_kontrolleri: checks.slice(0, LIMIT),
        ozet: {
          oneri: props.length,
          geciken_oneri: props.filter((p) => p.gecikme_gun > 0).length,
          aksiyon: actions.length,
        },
      };
    }
    case "oneri_detayi": {
      const id = String(a.id || "")
        .trim()
        .toUpperCase();
      const p = visible.find((x) => x.id === id);
      if (!p)
        throw new ToolError(
          id + " bulunamadı ya da bu öneriyi görme yetkin yok.",
        );
      const campaign = state.settings?.campaigns?.find(
        (c) => c.id === p.campaign,
      )?.title;
      return {
        ...brief(p),
        oneren:
          p.anonymous && p.author === ANON ? "Anonim çalışan" : name_(p.author),
        birlikte_onerenler: (p.coAuthors || []).map(name_),
        departman: p.department,
        mudurluk: p.directorate,
        kategori: p.category,
        lokasyon: p.location || null,
        kampanya: campaign || null,
        gonderim: trGunuIso(p.created),
        sorun: p.problem,
        cozum: p.solution,
        beklenen_fayda: p.expectedBenefit || null,
        ret_nedeni: p.rejectReason || null,
        mukerrer_oldugu: p.duplicateOf || null,
        aksiyonlar: (p.actions || []).map((x: any) => ({
          is: x.title,
          sorumlu: name_(x.owner),
          hedef_tarih: x.due,
          durum: x.status,
        })),
        kazanc:
          p.gain && p.gain.valid !== false
            ? {
                tur: p.gain.type,
                tutar: p.gain.amount,
                donem: p.gain.period,
                onceki: p.gain.before,
                sonraki: p.gain.after,
                onayli: !!p.gain.approved,
                kontrol: p.gain.check
                  ? {
                      sonuc: p.gain.check.result,
                      olculen_tutar: p.gain.check.amount,
                      not: p.gain.check.note,
                      tarih: kurulumGunu(Date.parse(p.gain.check.at)),
                    }
                  : null,
              }
            : null,
        puan: p.score?.valid !== false ? (p.score?.total ?? null) : null,
        puan_sinifi:
          p.score && p.score.valid !== false && !isLegacyScore(p.score)
            ? scoreGrade(p.score, scoringOf(state).grades) || null
            : null,
        puan_tablosu: p.score
          ? isLegacyScore(p.score)
            ? "eski"
            : "güncel"
          : null,
        hizli_kaizen: !!p.quickKaizen,
        oneri_tipi: p.proposalType || null,
        yayginlastirma: p.spread ? { bolumler: p.spread.operations, not: p.spread.note || null } : null,
        ekler: (p.attachments || []).map((x: any) => ({
          ad: x.name,
          tur:
            x.kind === "after"
              ? "sonra"
              : x.kind === "before"
                ? "önce"
                : "belge",
        })),
        son_hareketler: (p.history || []).slice(0, 10).map((h: any) => ({
          tarih: trGunuIso(String(h.at)),
          kisi: name_(h.actor),
          not: h.text,
        })),
        yorumlar: (p.comments || []).slice(-10).map((c) => ({
          tarih: trGunuIso(c.at),
          kisi: name_(c.actor),
          metin: c.text,
        })),
      };
    }
    case "benzer_oneriler": {
      let target: any;
      if (a.id) {
        const id = String(a.id).trim().toUpperCase();
        target = visible.find((x) => x.id === id);
        if (!target)
          throw new ToolError(
            id + " bulunamadı ya da bu öneriyi görme yetkin yok.",
          );
      } else {
        target = {
          title: String(a.baslik || "").slice(0, 200),
          problem: String(a.sorun || "").slice(0, 3000),
          solution: String(a.cozum || "").slice(0, 3000),
          operation: String(a.bolum || ""),
        };
        if (!target.title && !target.problem)
          throw new ToolError(
            "Bir öneri numarası (id) ya da başlık/sorun metni verin.",
          );
      }
      // Web'deki benzer öneri listesiyle aynı: tüm kayıtlarda aranır, yalnız özet bilgi döner.
      const { hits, provider } = await findSimilarSafe(
        target,
        state.proposals,
        state.settings?.synonyms || [],
      );
      return {
        yontem: provider,
        sonuclar: hits.map((h) => ({
          id: h.proposal.id,
          baslik: h.proposal.title,
          bolum: h.proposal.operation,
          durum: h.proposal.status,
          puan: h.score,
          ortak_kelimeler: h.shared,
          acabilir: canSee(h.proposal, viewer as any, ctx),
        })),
      };
    }
    case "gecikenler": {
      const min = Math.max(0, Math.min(365, Number(a.en_az_gun) || 0));
      const dirs = adSuzgeci(
        a.mudurluk,
        [...users.map((u) => u.directorate), ...visible.map((p) => p.directorate).filter(Boolean)],
        "müdürlük",
      );
      const late = visible
        .filter(
          (p) =>
            overdueDays(p) > min &&
            (!dirs || dirs.has(dirOf(p.owner)) || dirs.has(p.directorate)),
        )
        .map((p) => ({ ...brief(p), sorumlu_mudurluk: dirOf(p.owner) }))
        .sort((x, y) => y.gecikme_gun - x.gecikme_gun);
      const count = (key: (x: any) => string) =>
        Object.entries(
          late.reduce(
            (m: any, x) => ((m[key(x)] = (m[key(x)] || 0) + 1), m),
            {},
          ),
        )
          .map(([ad, adet]) => ({ ad, adet }))
          .sort((x: any, y: any) => y.adet - x.adet);
      return {
        toplam: late.length,
        destek_biriminde_bekleyen: late.filter((x) => x.destek_bekleyen.length)
          .length,
        sorumluya_gore: count((x) => x.sorumlu),
        mudurluge_gore: count((x) => x.sorumlu_mudurluk),
        oneriler: late.slice(0, LIMIT),
      };
    }
    case "kazanc_ozeti": {
      const day = /^\d{4}-\d{2}-\d{2}$/;
      if (
        (a.baslangic && !day.test(a.baslangic)) ||
        (a.bitis && !day.test(a.bitis))
      )
        throw new ToolError("Tarihleri YYYY-AA-GG biçiminde verin.");
      const bolumler = adSuzgeci(
        a.bolum,
        [...(state.operations || []), ...visible.map((p) => p.operation)],
        "bölüm",
      );
      const rows = visible.filter((p) => {
        const g: any = p.gain;
        if (
          !g ||
          !g.approved ||
          g.valid === false ||
          ["Reddedildi", "İptal edildi"].includes(p.status)
        )
          return false;
        const at = trGunuIso(String(g.approvedAt || p.stageAt));
        return (
          (!a.baslangic || at >= a.baslangic) &&
          (!a.bitis || at <= a.bitis) &&
          (!bolumler || bolumler.has(p.operation))
        );
      });
      // doneme_gore: aynı dönemin ham tutarları (tek seferlik, aylık, yıllık ayrı satırda; birbirine eklenmez).
      // ture_gore ve bolume_gore birden çok dönemi aynı satırda toplar; ham tutar orada anlamsızdır (aylık
      // 10.000 + yıllık 120.000 = 130.000 gibi). Bu kırılımlar ilk yıl kazancını (gainFigures.annual: aylık × 12,
      // yıllık, tek seferlik) toplar; ana sayfa kutusu ve rapor oluşturucuyla aynı fonksiyondur.
      const sum = (key: (p: Proposal) => string, raw: boolean) =>
        Object.entries(
          rows.reduce((m: any, p) => {
            const k = key(p);
            m[k] = m[k] || (raw ? { oneri: 0, tutar_tl: 0, ilk_yil_tl: 0 } : { oneri: 0, ilk_yil_tl: 0 });
            m[k].oneri++;
            if (raw) m[k].tutar_tl += Number(p.gain!.amount) || 0;
            m[k].ilk_yil_tl += gainFigures(p.gain).annual;
            return m;
          }, {}),
        ).map(([ad, v]: any) => ({ ad, ...v }));
      return {
        oneri_sayisi: rows.length,
        toplam_ilk_yil_tl: Math.round(
          rows.reduce((a, p) => a + gainFigures(p.gain).annual, 0),
        ),
        doneme_gore: sum((p) => p.gain!.period, true),
        ture_gore: sum((p) => p.gain!.type, false),
        bolume_gore: sum((p) => p.operation, false).sort(
          (x: any, y: any) => y.ilk_yil_tl - x.ilk_yil_tl,
        ),
        not: "doneme_gore: tutar_tl dönemin ham tutarıdır (tek seferlik, aylık, yıllık ayrı; birbirine eklenmez). ilk_yil_tl her kırılımda ilk yıl kazancıdır (aylık × 12, yıllık, tek seferlik), tür ve bölüm kırılımları bununla toplanır. Parasal olmayan kazançların tutarı 0'dır.",
      };
    }
    default:
      throw new ToolError("Bilinmeyen araç: " + name);
  }
}
