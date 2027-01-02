import { kurulumGunu } from "./saat-dilimi.mjs";
import { gunGecerli } from "./ortak-zaman.mjs";
import { applyImport } from "./proposal-import";
import { possibleDuplicates } from "./similar";
import {
  implementationState,
  STAGES,
  CLOSED,
  REJECT_REASONS,
  State,
  User,
  Proposal,
  Transfer,
  TransferChange,
  canEnterFor,
  canSee,
  ownerCanChange,
  managesProposal,
  Campaign,
  CATEGORY_LIST,
  activeCampaigns,
  NOT_IMPLEMENTED,
  NOT_IMPLEMENTED_REASONS,
  MANAGER_ROLES,
  MAX_FORWARDS,
  MIN_METIN,
  gorunen,
  waiting,
  adDuzelt,
  adAnahtari,
  MALIYET_KALEMLERI,
  parasal,
  MAX_REVISION_FILES,
  MAX_FILES_TOTAL,
  filesTotal,
  SAFETY,
  canEvaluate,
  leaveOf,
  todayTR,
  CURRENCIES,
  ANON_LABEL,
  scrubName,
} from "./model";
import { REPORT_IDS, REPORTS } from "./dashboard";
import {
  LIST_META,
  kimlikTekrari,
  activeNames,
  guvenlikSinifi,
  activeSubs,
  applyRenames,
  applyTargetDays,
  listOf,
  gradeOf,
  scoreTotal,
  scoringOf,
  validateList,
  validateDayCount,
  validateScoring,
  validateTargetDays,
  type ListKey,
} from "./definitions";
import { NOTIFY_RULES, type NotifyEvent } from "./notify";
import {
  DEFAULT_REWARD_SETTINGS,
  buildReward,
  rewardText,
  shares,
  validateRewardSettings,
} from "./rewards";
import { GAIN_CHECK_RESULTS, gainCheckDue, gainCheckSettings, validateGainCheck } from "./gain-check";
/** Aşama → atama matrisindeki görev. */
export const MATRIS_GOREVI: Record<string, string> = {
  [STAGES[0]]: "pre",
  [STAGES[1]]: "operationOwner",
  [STAGES[2]]: "operationOwner",
  [STAGES[3]]: "operationOwner",
  [STAGES[4]]: "gain",
  "Kazanç düzeltmesi bekliyor": "gain",
  [STAGES[6]]: "score",
};
/** Pasife alınan kişinin işlerinin otomatik geçişinde devir kaydının nedeni. */
const LEFT = "Kullanıcı pasife alındı";
const NOTIFY_KEYS: string[] = NOTIFY_RULES.map((r) => r.key);
/**
 * Aksiyon ve destek işinin adı ve hedef tarihi (ek tur, 19 Aralık 2026): takvimde olan bir gün, 2000–2100 arası; ad en çok
 * 200 harf. Eskiden "0001-01-01" ("01.01.1 Gecikti"), "9999-12-31" ve düzenlemede "yarın" kabul ediliyordu.
 */
function isKontrol(b: any) {
  const assert = (v: any, m: string) => {
    if (!v) throw new Error(m);
  };
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(b.due || ""));
  const d = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  assert(
    !!m && !!d && d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] && +m[1] >= 2000 && +m[1] <= 2100,
    "Hedef tarih geçerli bir gün olmalı (2000–2100).",
  );
  assert(gorunen(b.title).length >= MIN_METIN, "İşin adı en az 5 karakter olmalı.");
  assert(String(b.title).trim().length <= 200, "İşin adı en çok 200 karakter olabilir.");
}

/** Yalnız kendi önerisine (b.id) dokunan işlemler: sunucu bütün öneriler yerine o satırı okur (IVM-04, 24 Aralık 2026).
 * 10.000 öneride tek yorum 2-4 sn sürüyor, 6 kişi aynı anda 1,6 GB bellek kullanıyordu. Listede olmayan işlem bütün
 * önerileri okumaya devam eder (güvenli yön); tests/tek-oneri.test.ts liste ile kodun uyuştuğunu denetler. */
export const TEK_ONERI = new Set([
  "cancel", "rollback", "coAuthorAnswer", "comment", "safetyAck", "gainCheck", "forward", "transfer", "revision", "resubmit",
  "safety", "reject", "correct", "spread", "gainEdit", "addAction", "editWork", "actionUpdate", "finish", "support", "supportFlag", "addAttachment",
  "supportTicket", "supportUpdate", "gain", "gainReturn", "gainApprove", "score", "withdraw", "editOwn",
]);
/** İşlemin okuması gereken öneriler; null: bütünü. */
export function okunacakOneriler(b: any): { ids: string[]; bolumdekiler?: boolean } | null {
  if (typeof b?.id !== "string") return null;
  if (TEK_ONERI.has(b.action)) return { ids: [b.id] };
  if (b.action === "duplicate") return { ids: [b.id, String(b.of ?? "")] };
  // Kabul, aynı bölümdeki çok benzer önerilere bakar (possibleDuplicates).
  if (b.action === "accept") return { ids: [b.id], bolumdekiler: true };
  return null;
}
export function applyCommand(s: State, b: any, u: User, us: User[]) {
  const now = new Date().toISOString();
  const assert = (v: any, m: string) => {
    if (!v) {
      const e: any = new Error(m);
      if (/yetki/i.test(m)) e.status = 403; // "Yetkiniz yok.", "Devir yetkiniz yok." …
      throw e;
    }
  };
  const validUser = (id: string) =>
    us.some((x) => x.id === id && x.active !== 0);
  const reason = () =>
    assert(
      typeof b.reason === "string" && gorunen(b.reason).length >= MIN_METIN,
      "En az 5 karakterlik gerekçe yazın.",
    );
  const audit = (text: string) =>
    s.audit.unshift({ at: now, actor: u.id, text });
  // Anonim öneride geçmiş metnine önerenin adı yazılmaz (devir, yönlendirme gibi ad içeren kayıtlar).
  const anonText = (p: Proposal, text: string) => {
    const n = p.anonymous ? us.find((x) => x.id === p.author)?.name : "";
    return scrubName(text, n);
  };
  const log = (p: Proposal, text: string) => {
    p.history.unshift({ at: now, actor: u.id, text: anonText(p, text) });
    (p as any)._touched = true; // Komut yolu bu işaretle kaydın sürümünü (rev) günceller.
  };
  const nameOf = (id?: string) =>
    id ? us.find((x) => x.id === id)?.name || id : "—";
  /** Devri geri alınabilir şekilde kaydeder. */
  /** E-posta bildirimleri için olay kaydı. Komut yolu (route) olayları alır, kurallara göre e-postaya çevirir. */
  const emit = (e: Omit<NotifyEvent, "actor">) => {
    ((s as any)._events ||= []).push({ ...e, actor: u.id });
  };
  const recordTransfer = (t: Omit<Transfer, "id" | "at" | "actor">) => {
    for (const c of t.changes)
      if (c.type === "owner" && c.proposalId && c.prev === c.next) continue; // yalnız bölümü değişen kayıt
      else if (c.type === "owner" && c.proposalId)
        emit({
          type: "transfer",
          proposalId: c.proposalId,
          prevOwner: c.prev,
          text: t.reason,
        });
      else if (c.type === "action" && c.proposalId)
        emit({
          type: "action",
          proposalId: c.proposalId,
          actionId: c.actionId,
        });
    if (!t.changes.length && !t.merge) return;
    s.transfers = [
      { id: crypto.randomUUID(), at: now, actor: u.id, ...t },
      ...(s.transfers || []),
    ].slice(0, 500);
  };
  const rule = (op: string) => {
    // Birleştirilen bölümün kapalı önerisi geri alınırsa yeni bölümün sorumluları geçerlidir.
    const merged = s.settings?.mergedOperations || {};
    for (let i = 0; i < 20 && merged[op]; i++) op = merged[op];
    const r = s.matrix.find((x) => x.operation === op);
    assert(r, "Bölüm için atama matrisi eksik.");
    return r;
  };
  // Kendi önerisinde karar vermek: ön değerlendirme, bölüm değerlendirmesi, kazanç onayı, puanlama.
  const DECISIONS = [STAGES[0], STAGES[1], STAGES[5], STAGES[6]];
  const isMine = (p: Proposal, id?: string) =>
    !!id &&
    (p.author === id || p.enteredBy === id || (p.coAuthors || []).includes(id));
  /** Kurum "izindeyken müdürüne geçsin" dediyse ve kişi bugün izindeyse. */
  const away = (id?: string) =>
    !!id && s.settings?.leaveMode === "manager" && !!leaveOf(s, id);
  /** Kararı devralacak üst: müdür zinciri, yoksa sistem yöneticisi. Öneriyi yazan kişi atlanır. */
  const above = (p: Proposal, from?: string) => {
    const seen = new Set<string>();
    let cur = us.find((x) => x.id === from)?.manager;
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      if (validUser(cur) && !isMine(p, cur) && !away(cur)) return cur;
      cur = us.find((x) => x.id === cur)?.manager;
    }
    return us.find(
      (x) =>
        x.role === "admin" && x.active !== 0 && x.id !== from && !isMine(p, x.id),
    )?.id;
  };
  /** Revizyonu yapacak kişi: öneren; ayrıldıysa ortağı, o da yoksa müdürü.
   * Anonim öneride müdüre gitmek yazanı ele verirdi; bölüm sorumlusu tamamlar. */
  const reviser = (p: Proposal) => {
    if (validUser(p.author)) return p.author;
    const co = (p.coAuthors || []).find(validUser);
    if (co) return co;
    const op = s.matrix.find((r) => r.operation === p.operation)?.operationOwner;
    return (
      (p.anonymous ? (validUser(op) ? op : above(p)) : above(p, p.author)) ||
      p.author
    );
  };
  const notOwnProposal = () => {
    const p = s.proposals.find((x) => x.id === b.id)!;
    if (!isMine(p, u.id)) return;
    // Tek yöneticili ilk kurulumda karar verecek başka kimse yoksa süreç kilitlenmesin.
    assert(
      !us.some(
        (x) => !isMine(p, x.id) && canEvaluate(x as any, p.status, s.matrix),
      ),
      "Kendi verdiğin ya da girdiğin öneri için karar veremezsin; yetkili başka birine yönlendir.",
    );
  };
  // Kazançta dört göz (IVM-02, 24 Aralık 2026): kazancı giren onaylamaz; ilk onayı veren ikincisini vermez. İşi kendine
  // devretmek de onay sayılır, bu yüzden aynı denetim devirde de çalışır. Yetkili başka kimse yoksa süreç kilitlenmez.
  const gainSecondEye = (p: Proposal, who: string) => {
    const g = p.gain;
    if (!g || (g.by !== who && (g.evaluatorPending || g.evaluatorApproval?.by !== who))) return;
    assert(
      !us.some(
        (x) =>
          x.id !== who && x.id !== g.by && !isMine(p, x.id) && validUser(x.id) && canEvaluate(x as any, STAGES[5], s.matrix),
      ),
      g.by === who
        ? "Kazancı giren kişi onaylayamaz; yetkili başka birine yönlendir."
        : "İlk kazanç onayını veren kişi ikinci onayı veremez; yetkili başka birine yönlendir.",
    );
  };
  /** Kazancın ikinci onayı değerlendirenin müdüründedir. Eski dosya aktarımı kişiyi kendi yöneticisi yapabiliyordu; o kayıtta iki
   * onay tek tıkla bitiyordu (1 Ocak 2027). Böyle kişide onay kazancı girmemiş bir yöneticiye, yoksa yetkili başka birine geçer. */
  const ikinciOnay = (p: Proposal) => {
    const mudur = us.find((x) => x.id === p.evaluator)?.manager;
    if (!mudur || mudur !== p.evaluator) return mudur;
    const uygun = us.filter((x) => x.id !== mudur && !isMine(p, x.id) && validUser(x.id) && canEvaluate(x as any, STAGES[5], s.matrix));
    const giren = (x: User) => Number(x.id === p.gain?.by);
    const sira = [...uygun].sort((a, b) => giren(a) - giren(b) || Number(b.role === "admin") - Number(a.role === "admin"))[0];
    // Başka yetkili yoksa (tek yöneticili ilk kurulum) akış durmaz, onay kendisinde kalır; gainApprove bunu geçmişe yazar.
    return sira && sira.id !== p.gain?.by ? sira.id : mudur;
  };
  const ownerFor = (p: Proposal, status: string) => {
    const r = rule(p.operation);
    const active = (key: string) => r[key];
    const id =
      status === STAGES[0]
        ? active("pre")
        : status === STAGES[1] || status === STAGES[2] || status === STAGES[3]
          ? active("operationOwner")
          : status === STAGES[4] || status === "Kazanç düzeltmesi bekliyor"
            ? active("gain")
            : status === STAGES[5]
              ? p.gain?.evaluatorPending
                ? p.evaluator
                : ikinciOnay(p)
              : status === STAGES[6]
                ? active("score")
                : "";
    // Bölümün bu görevine henüz kimse atanmadıysa öneri havuzda bekler (29 Aralık 2026 kararı); yönetici sorumluyu girince
    // kendiliğinden ona geçer (matrix).
    if (!id && !CLOSED.includes(status) && MATRIS_GOREVI[status]) return "";
    // Sorumlu pasife alınmışsa iş durmasın: önce onun müdürüne, o da yoksa sistem yöneticisine gider.
    // (Yedek zorunlu değildir; kalıcı çözüm için matriste yeni sorumlu seçilir veya "İşleri devret" kullanılır.)
    if (!CLOSED.includes(status) && id && !validUser(id)) {
      const mgr = us.find((x) => x.id === id)?.manager;
      const fallback =
        mgr && validUser(mgr)
          ? mgr
          : us.find((x) => x.role === "admin" && x.active !== 0)?.id;
      if (fallback) {
        p.history.unshift({
          at: now,
          actor: u.id,
          text: (p.anonymous && id === p.author ? ANON_LABEL : nameOf(id)) +
            " pasif olduğu için iş " +
            nameOf(fallback) +
            " kişisine yönlendirildi.",
        });
        return fallback;
      }
    }
    if (!CLOSED.includes(status) && validUser(id) && away(id)) {
      const up = above(p, id);
      if (up && up !== id) {
        p.history.unshift({
          at: now,
          actor: u.id,
          text:
            nameOf(id) + " izinde olduğu için iş " + nameOf(up) + " kişisine geçti.",
        });
        return up;
      }
    }
    // Sorumlu öneriyi yazan kişiyse karar üstüne geçer. Anonim öneride geçmişe neden yazılmaz (kimliği ele verir).
    if (DECISIONS.includes(status) && isMine(p, id)) {
      const up = above(p, id);
      if (up) {
        if (!p.anonymous)
          p.history.unshift({
            at: now,
            actor: u.id,
            text:
              nameOf(id) +
              " öneriyi verdiği ya da girdiği için karar " +
              nameOf(up) +
              " kişisine geçti.",
          });
        return up;
      }
    }
    if (!CLOSED.includes(status))
      assert(
        validUser(id),
        "İlgili aşamanın sorumlusu veya değerlendiricinin müdürü tanımlı değil.",
      );
    return id || "";
  };
  const setStage = (p: Proposal, status: string) => {
    const old = p.status;
    if (CLOSED.includes(status)) p.lastActiveStage = old;
    p.stageLog = [
      ...(p.stageLog || []),
      { stage: old, from: p.stageAt, to: now },
    ];
    p.owner = ownerFor(p, status);
    p.status = status;
    p.stageAt = now;
    p.forwards = undefined;
    // Ret ve iptal bildirimleri kendi işlemlerinde (gerekçeyle) üretilir.
    if (status === "Tamamlandı") emit({ type: "completed", proposalId: p.id });
    else if (
      !["Reddedildi", "İptal edildi", NOT_IMPLEMENTED, SAFETY].includes(status)
    )
      emit({ type: "stage", proposalId: p.id, from: old, to: status });
    log(
      p,
      old +
        " → " +
        status +
        (p.owner
          ? " · " + (us.find((x) => x.id === p.owner)?.name || p.owner)
          : CLOSED.includes(status) || status === SAFETY
            ? ""
            : " · sorumlu bekleniyor"),
    );
  };
  // Uygulamanın ayrı "başlat / bitir" adımı yok (saha kuralı, 17.12.2026): ilk aksiyon yazılınca uygulama başlar,
  // son açık aksiyon kapanınca (en az biri yapıldıysa ve beklenen birim yoksa) öneri kazanç girişine geçer.
  const advance = (p: Proposal) => {
    // Son aksiyon kapanınca birim beklemesi de kapanır: ayrıca işaret kaldırmak ikinci iş oluyordu (29 Aralık 2026).
    if (b.action === "actionUpdate" && b.status !== "Başlamadı" && p.actions.some((a) => a.status === "Tamamlandı") && p.actions.every((a) => ["Tamamlandı", "Yapılamadı", "İptal edildi"].includes(a.status)))
      for (const a of p.support)
        if (!["Tamamlandı", "İptal edildi"].includes(a.status)) {
          a.status = "Tamamlandı";
          log(p, a.unit + " bekleme işareti kaldırıldı: bütün aksiyonlar kapandı.");
        }
    if (p.status === STAGES[2] && p.actions.length) setStage(p, STAGES[3]);
    if (p.status === STAGES[3] && implementationState(p) === "ready")
      setStage(p, STAGES[4]);
  };
  // Öneri geri alınır ya da iptal edilirse ödenmemiş ödülleri de iptal edilir.
  const cancelRewards = (p: Proposal, why: string) => {
    for (const r of s.rewards || [])
      if (
        r.proposalId === p.id &&
        ["Onay bekliyor", "Onaylandı"].includes(r.status)
      ) {
        r.status = "İptal edildi";
        r.note = why;
        r.decidedAt = now;
        log(p, "Ödül kaydı iptal edildi: " + why);
      }
  };
  if (b.action === "create") {
    assert(gorunen(b.title).length >= 5, "Başlık en az 5 karakter olmalı.");
    assert(
      gorunen(b.problem).length >= MIN_METIN,
      "Mevcut durumu en az 5 karakterle açıklayın.",
    );
    const urgent = !!b.urgent;
    assert(
      urgent || gorunen(b.solution).length >= 5,
      "Çözüm önerisini açıklayın.",
    );
    // Çalışan adına giriş: öneri (ve ödül) çalışanın olur, giren kişi kayıtta görünür.
    const onBehalf = String(b.onBehalfOf || "");
    assert(
      !onBehalf || (validUser(onBehalf) && onBehalf !== u.id),
      "Adına giriş yaptığın kişiyi aktif kullanıcılardan seç.",
    );
    assert(
      !onBehalf || canEnterFor(u, us.find((x) => x.id === onBehalf)),
      "Yalnız kendi ekibinden biri adına öneri girebilirsin.",
    );
    assert(
      !onBehalf || !b.anonymous,
      "Başkası adına girilen öneri anonim olamaz.",
    );
    const owner = onBehalf ? us.find((x) => x.id === onBehalf)! : u;
    assert(s.operations.includes(b.operation), "Bölüm seçin.");
    assert(
      !b.category || activeNames(s, "categories").includes(b.category),
      "Öneri sınıfını listeden seçin.",
    );
    assert(
      !b.subcategory ||
        activeSubs(s, b.category || activeNames(s, "categories")[0]).includes(
          b.subcategory,
        ),
      "Alt sınıfı listeden seçin.",
    );
    const attachments = b.attachments || [];
    assert(
      attachments.length <= 3 &&
        attachments.every(
          (a: any) =>
            a.name &&
            /^data:(image\/(png|jpeg|webp)|application\/pdf);base64,/.test(
              a.data,
            ) &&
            a.data.length < 700000,
        ),
      "En fazla 3 adet, her biri 500 KB altında PNG/JPG/WebP/PDF eklenebilir.",
    );
    assert(filesTotal(attachments) <= MAX_FILES_TOTAL, "Dosyalar toplamda çok büyük. Daha küçük bir PDF seç ya da daha az dosya ekle.");
    const coAuthors: string[] = Array.isArray(b.coAuthors)
      ? Array.from(new Set(b.coAuthors as string[]))
      : [];
    assert(
      coAuthors.length <= 5 &&
        coAuthors.every((id) => validUser(id) && id !== owner.id),
      "Ortak öneri sahipleri aktif kullanıcılardan seçilmeli (en fazla 5).",
    );
    const locations = s.settings?.locations || [];
    assert(
      !b.location || locations.includes(b.location),
      "Lokasyonu listeden seçin.",
    );
    const anonymous = !!b.anonymous;
    const campaign = String(b.campaign || "");
    assert(
      !campaign ||
        activeCampaigns(s.settings?.campaigns).some((c) => c.id === campaign),
      "Seçilen kampanya şu an açık değil.",
    );
    assert(
      !anonymous || !coAuthors.length,
      "Anonim öneride ortak öneren eklenemez.",
    );
    const p: Proposal = {
      id:
        "KZ-" +
        kurulumGunu().slice(0, 4) +
        "-" +
        String(
          Math.max(
            s.proposals.reduce(
              (n, p) => Math.max(n, Number(p.id.split("-").at(-1)) || 0),
              0,
            ) + 1,
            // Sunucunun ayırdığı sıra numarası (app/api/command → reserveNumber): aynı anda öneri yazan iki kişi
            // aynı numarayı hesaplayıp çakışmasın. İstemciden gelen _no komut yolunda silinir.
            Number(b._no) || 0,
          ),
        ).padStart(4, "0"),
      title: b.title.trim().slice(0, 200),
      problem: b.problem.slice(0, 6000),
      solution: String(b.solution || "").trim().slice(0, 6000) || "—",
      operation: b.operation,
      category: b.category || activeNames(s, "categories")[0],
      ...(b.subcategory ? { subcategory: String(b.subcategory) } : {}),
      author: owner.id,
      ...(onBehalf ? { enteredBy: u.id } : {}),
      department: owner.department,
      directorate: owner.directorate,
      status: STAGES[0],
      owner: "",
      created: now,
      stageAt: now,
      due: "",
      actions: [],
      support: [],
      history: [],
      // Öneriyle gelen fotoğraflar "önce" görselidir; uygulama sonrası "sonra" fotoğrafı ayrıca eklenir.
      attachments: attachments.map((a: any) => ({
        name: String(a.name).slice(0, 120),
        data: a.data,
        kind: /^data:image\//.test(a.data) ? "before" : "",
        at: now,
        by: u.id,
      })),
      coAuthors,
      location: b.location || "",
      ...(anonymous ? { anonymous: true } : {}),
      ...(campaign ? { campaign } : {}),
      ...(b.alreadyImplemented ? { alreadyImplemented: true } : {}),
      expectedBenefit: String(b.expectedBenefit || "")
        .trim()
        .slice(0, 1000),
    };
    if (urgent) {
      // Acil bildirimde alan sorulmaz; iş güvenliği konusudur.
      const guvenlik = guvenlikSinifi(s);
      if (guvenlik) {
        p.category = guvenlik;
        delete p.subcategory;
      }
      p.lastActiveStage = STAGES[0];
      p.status = SAFETY;
      p.safety = { to: s.settings?.safetyOfficer || "", by: u.id, at: now };
      log(p, "Acil güvenlik riski olarak İSG'ye iletildi.");
      s.proposals.unshift(p);
      emit({ type: "safety", proposalId: p.id });
      return p.id;
    }
    p.owner = ownerFor(p, p.status);
    log(
      p,
      onBehalf
        ? "Öneri " +
            owner.name +
            " adına gönderildi" +
            (p.alreadyImplemented ? " (zaten uygulanmış)." : ".")
        : p.alreadyImplemented
          ? "Öneri gönderildi (öneren: zaten uyguladım)."
          : "Öneri gönderildi.",
    );
    s.proposals.unshift(p);
    emit({ type: "created", proposalId: p.id });
    return p.id;
  }
  if (b.action === "importProposals") {
    // Toplu aktarım: plan sunucuda planImport ile doğrulanmış olarak gelir. E-posta (olay) ve ödül üretilmez.
    assert(
      u.role === "admin",
      "Toplu aktarım yalnız sistem yöneticisine açıktır.",
    );
    const idByUsername = new Map(
      us.map((x) => [String(x.username || "").toLowerCase(), x.id]),
    );
    const byId = new Map(
      us.map((x) => [
        x.id,
        { department: x.department, directorate: x.directorate },
      ]),
    );
    // Paket kimliği: tarih-saat + kısa rastgele ek (aynı saniyedeki iki aktarım çakışmasın).
    const batch =
      "AKT-" +
      now.replace(/\D/g, "").slice(0, 14) +
      "-" +
      Math.random().toString(36).slice(2, 6);
    const n = applyImport(
      s,
      b.plan,
      idByUsername,
      byId,
      u.id,
      now,
      (p, status) => {
        // Değerlendirme sonrası aşamalarda "değerlendiren" bölüm sorumlusu sayılır (Kazanç onayı müdürü bundan bulunur).
        if (STAGES.indexOf(status) >= 2)
          p.evaluator = rule(p.operation).operationOwner;
        return ownerFor(p, status);
      },
      batch,
    );
    s.importBatches = [
      {
        id: batch,
        at: now,
        by: u.id,
        count: n,
        newUsers: Array.isArray(b.newUserIds) ? b.newUserIds : [],
      },
      ...(s.importBatches || []),
    ].slice(0, 50);
    audit(n + " öneri eski sistemden toplu aktarımla alındı (" + batch + ").");
    return n;
  }
  if (b.action === "deleteImported") {
    // Aktarılan önerileri siler: bir aktarım paketinin tamamı (geri al) ya da seçili kayıtlar.
    // Yalnız eski sistemden gelen kayıtlar silinebilir; İvme'de açılan öneriler bu yolla silinmez.
    assert(
      u.role === "admin",
      "Aktarılan kayıtları yalnız sistem yöneticisi silebilir.",
    );
    const batch = b.batch
      ? (s.importBatches || []).find((x) => x.id === b.batch)
      : null;
    if (b.batch)
      assert(
        batch && !batch.undone,
        "Aktarım bulunamadı ya da zaten geri alındı.",
      );
    const ids: string[] = batch
      ? s.proposals
          .filter((p) => p.imported?.batch === batch.id)
          .map((p) => p.id)
      : Array.isArray(b.ids)
        ? Array.from(new Set(b.ids.map(String)))
        : [];
    assert(ids.length > 0, "Silinecek aktarılan kayıt yok.");
    const targets = ids.map((id) => s.proposals.find((p) => p.id === id));
    assert(
      targets.every((p) => p && p.legacyNo),
      "Yalnız eski sistemden aktarılan öneriler silinebilir.",
    );
    const paid = (s.rewards || []).filter(
      (r: any) => ids.includes(r.proposalId) && r.status === "Ödendi",
    );
    assert(
      !paid.length,
      "Ödülü ödenmiş kayıt silinemez: " +
        paid.map((r: any) => r.proposalId).join(", "),
    );
    const gone = new Set(ids);
    s.proposals = s.proposals.filter((p) => !gone.has(p.id));
    s.rewards = (s.rewards || []).filter((r: any) => !gone.has(r.proposalId));
    for (const p of s.proposals) {
      if (p.duplicateOf && gone.has(p.duplicateOf)) delete p.duplicateOf;
      if (p.duplicates?.some((x) => gone.has(x)))
        p.duplicates = p.duplicates.filter((x) => !gone.has(x));
    }
    // Paket kayıtlarını güncelle; geri alınan paketin pasif kullanıcıları silinmeye adaydır.
    const candidates: string[] = [];
    for (const x of s.importBatches || []) {
      const left = s.proposals.filter((p) => p.imported?.batch === x.id).length;
      if (!x.undone && left === 0) {
        x.undone = { at: now, by: u.id, removed: x.count };
        candidates.push(...x.newUsers);
      }
    }
    audit(
      ids.length +
        " aktarılan öneri silindi" +
        (batch ? " (aktarım geri alındı: " + batch.id + ")" : "") +
        ": " +
        targets
          .map((p) => p!.legacyNo)
          .slice(0, 20)
          .join(", "),
    );
    return { removed: ids.length, userCandidates: candidates };
  }
  if (b.action === "matrix") {
    assert(u.role === "admin", "Matris düzenleme yetkiniz yok.");
    const r = rule(b.operation);
    for (const key of ["pre", "operationOwner", "gain", "score"]) {
      assert(validUser(b[key]), "Her aşama için aktif kullanıcı seçin.");
    }
    assert(
      !b.directorate || us.some((x) => x.directorate === b.directorate),
      "Geçerli bir müdürlük seçin.",
    );
    const keys = MATRIS_GOREVI;
    const affected = s.proposals.filter(
      (p) =>
        p.operation === b.operation &&
        keys[p.status] &&
        r[keys[p.status]] !== b[keys[p.status]],
    );
    Object.assign(r, {
      pre: b.pre,
      operationOwner: b.operationOwner,
      gain: b.gain,
      score: b.score,
      directorate: b.directorate || r.directorate || "",
    });
    // Havuzda bekleyenler, seçim ne olursa olsun yeni sorumluya geçer: bekleten zaten sorumlunun olmamasıydı.
    let havuzdan = 0;
    for (const p of affected) {
      if (p.owner) continue;
      p.owner = ownerFor(p, p.status);
      if (!p.owner) continue;
      havuzdan++;
      log(p, "Bölüme sorumlu atandı: " + nameOf(p.owner));
      emit({ type: "transfer", proposalId: p.id, text: "Bölüme sorumlu atandı" });
    }
    if (b.transfer) {
      const changes: TransferChange[] = [];
      for (const p of affected) {
        const prev = p.owner;
        p.owner = ownerFor(p, p.status);
        if (prev !== p.owner)
          changes.push({
            type: "owner",
            proposalId: p.id,
            prev,
            next: p.owner,
          });
        log(
          p,
          "Matris değişikliğiyle devir: " +
            nameOf(prev) +
            " → " +
            nameOf(p.owner),
        );
      }
      recordTransfer({
        kind: "matrix",
        to: "",
        reason: b.operation + " atama matrisi değişikliği",
        changes,
      });
    }
    audit(
      b.operation +
        " atama matrisi güncellendi. " +
        (b.transfer
          ? affected.length + " açık iş devredildi."
          : "Açık işler korundu."),
    );
    return { havuzdan } as any;
  }
  if (b.action === "unit") {
    assert(u.role === "admin", "Yetkiniz yok.");
    const unit = adDuzelt(b.unit);
    assert(
      gorunen(unit).length >= 2 && !s.units.some((x) => adAnahtari(x) === adAnahtari(unit)),
      "Benzersiz bir birim adı yazın.",
    );
    s.units.push(unit);
    audit("Destek birimi eklendi: " + unit);
    return;
  }
  // Yanlış eklenen birim ya da bölüm kalıcı oluyordu (kör test, 29 Aralık 2026).
  if (b.action === "removeUnit") {
    assert(u.role === "admin", "Yetkiniz yok.");
    assert(s.units.includes(b.unit), "Birim bulunamadı.");
    const n = s.proposals.filter((p) => waiting(p).includes(b.unit)).length;
    assert(!n, n + " açık öneri bu birimi bekliyor. Önce o beklemeler kapanmalı.");
    s.units = s.units.filter((x) => x !== b.unit);
    audit("Destek birimi silindi: " + b.unit);
    return;
  }
  if (b.action === "removeOperation") {
    assert(u.role === "admin", "Yetkiniz yok.");
    assert(s.operations.includes(b.operation), "Bölüm bulunamadı.");
    const n = s.proposals.filter((p) => p.operation === b.operation || p.spread?.operations.includes(b.operation)).length;
    assert(!n, n + " öneride kullanılan bölüm silinmez. Atama matrisi'nden başka bölümle birleştirin.");
    assert(
      !(s.settings?.campaigns || []).some((c) => c.operation === b.operation),
      "Bölüm bir kampanyada kullanılıyor. Önce kampanyadan çıkarın.",
    );
    assert(!Object.values(s.settings?.mergedOperations || {}).includes(b.operation), "Bu bölümle birleştirilmiş bölüm var; silinemez.");
    s.operations = s.operations.filter((x) => x !== b.operation);
    s.matrix = s.matrix.filter((r) => r.operation !== b.operation);
    audit("Bölüm silindi: " + b.operation);
    return;
  }
  if (b.action === "operation") {
    assert(u.role === "admin", "Yetkiniz yok.");
    const op = adDuzelt(b.operation);
    assert(
      gorunen(op).length >= 2 && !s.operations.some((x) => adAnahtari(x) === adAnahtari(op)),
      "Benzersiz bölüm adı yazın.",
    );
    if (s.settings?.mergedOperations?.[op]) {
      const { [op]: _eski, ...kalan } = s.settings.mergedOperations;
      s.settings = { ...s.settings, mergedOperations: kalan };
    }
    s.operations.push(op);
    // Sorumlular boş gelir ve yöneticide bekleyen iş olarak görünür: ekleyen kişinin yazılması atama yapılmış sanılıyordu.
    s.matrix.push({ operation: op, pre: "", operationOwner: "", gain: "", score: "" });
    audit("Bölüm eklendi: " + op);
    return;
  }
  if (b.action === "mergeOperation") {
    // Bölüm kapandı ya da birleşti: açık öneriler yeni bölüme taşınır; kapalı kayıtlar eski bölüm adıyla kalır.
    assert(u.role === "admin", "Yetkiniz yok.");
    assert(
      s.operations.includes(b.from) &&
        s.operations.includes(b.to) &&
        b.from !== b.to,
      "Kapanan ve devralan bölümü seçin.",
    );
    const byMatrix = [...STAGES.slice(0, 5), STAGES[6], "Kazanç düzeltmesi bekliyor"];
    let n = 0;
    const changes: TransferChange[] = [];
    for (const p of s.proposals) {
      if (p.operation !== b.from || CLOSED.includes(p.status)) continue;
      const prev = p.owner;
      p.operation = b.to;
      if (byMatrix.includes(p.status)) p.owner = ownerFor(p, p.status);
      n++;
      log(
        p,
        "Bölüm birleşti: " +
          b.from +
          " → " +
          b.to +
          (prev !== p.owner ? " · " + nameOf(prev) + " → " + nameOf(p.owner) : ""),
      );
      changes.push({ type: "owner", proposalId: p.id, prev, next: p.owner, prevOperation: b.from, nextOperation: b.to });
    }
    const merge = {
      from: b.from,
      to: b.to,
      row: s.matrix.find((r) => r.operation === b.from),
      index: s.operations.indexOf(b.from),
      campaigns: (s.settings?.campaigns || []).filter((c) => c.operation === b.from).map((c) => c.id),
    };
    recordTransfer({ kind: "matrix", to: "", reason: "Bölüm birleşti: " + b.from + " → " + b.to, changes, merge });
    s.operations = s.operations.filter((x) => x !== b.from);
    s.matrix = s.matrix.filter((r) => r.operation !== b.from);
    s.settings = {
      ...(s.settings || {}),
      mergedOperations: {
        ...(s.settings?.mergedOperations || {}),
        [b.from]: b.to,
      },
      ...(s.settings?.campaigns
        ? {
            campaigns: s.settings.campaigns.map((c) =>
              c.operation === b.from ? { ...c, operation: b.to } : c,
            ),
          }
        : {}),
    };
    audit("Bölüm birleşti: " + b.from + " → " + b.to + " · " + n + " açık öneri taşındı.");
    return { moved: n } as any;
  }
  if (b.action === "safetySettings") {
    assert(u.role === "admin", "Yetkiniz yok.");
    assert(!b.userId || validUser(b.userId), "Aktif kullanıcı seçin.");
    s.settings = { ...(s.settings || {}), safetyOfficer: b.userId || undefined };
    audit("İSG sorumlusu: " + (b.userId ? nameOf(b.userId) : "sistem yöneticileri"));
    return;
  }
  if (["leaveSettings", "leave", "applyLeaves"].includes(b.action)) {
    if (b.action === "leave") {
      const who = String(b.userId || u.id);
      assert(u.role === "admin" || who === u.id, "Yetkiniz yok.");
      assert(validUser(who), "Aktif kullanıcı seçin.");
      const { [who]: _eski, ...rest } = s.settings?.leaves || {};
      const clear = !b.from && !b.to;
      assert(
        clear ||
          (gunGecerli(b.from) &&
            gunGecerli(b.to) &&
            b.from <= b.to &&
            b.to >= todayTR()),
        "İzin başlangıcını ve bitişini geçerli tarihlerle girin.",
      );
      s.settings = {
        ...(s.settings || {}),
        leaves: clear ? rest : { ...rest, [who]: { from: b.from, to: b.to } },
      };
    } else {
      assert(u.role === "admin", "Yetkiniz yok.");
      if (b.action === "leaveSettings") {
        assert(["wait", "manager"].includes(b.mode), "Geçerli bir seçenek seçin.");
        s.settings = { ...(s.settings || {}), leaveMode: b.mode };
        audit(
          "İzindeki sorumlunun işi: " +
            (b.mode === "wait" ? "bekler" : "müdürüne geçer"),
        );
      }
    }
    // Bugün izinde olanın elindeki açık işler (ayar "müdürüne geçsin" ise).
    let moved = 0;
    const kime = new Set<string>();
    for (const p of s.proposals) {
      if (CLOSED.includes(p.status) || p.status === "Revizyon bekliyor") continue;
      if (!away(p.owner)) continue;
      const prev = p.owner;
      const next = above(p, prev);
      if (!next || next === prev) continue;
      p.owner = next;
      moved++;
      kime.add(next);
      log(p, nameOf(prev) + " izinde olduğu için iş " + nameOf(next) + " kişisine geçti.");
      recordTransfer({
        kind: "proposal",
        from: prev,
        to: next,
        reason: "İzin",
        changes: [{ type: "owner", proposalId: p.id, prev, next }],
      });
    }
    return { moved, to: [...kime] } as any;
  }
  if (b.action === "reassignUser") {
    // Kullanıcının tüm açık işlerini (öneri sorumluluğu, aksiyonlar, matris görevleri) tek seferde devreder.
    // Devir kaydedilir; "undoTransfer" ile geri alınabilir.
    assert(
      u.role === "admin",
      "Toplu devir yalnızca sistem yöneticisi tarafından yapılabilir.",
    );
    assert(
      us.some((x) => x.id === b.from),
      "Devredilecek kullanıcı bulunamadı.",
    );
    assert(
      validUser(b.to) && b.to !== b.from,
      "Devralacak aktif bir kullanıcı seçin.",
    );
    reason();
    const changes: TransferChange[] = [];
    for (const p of s.proposals) {
      if (CLOSED.includes(p.status)) continue;
      if (p.owner === b.from) {
        p.owner = b.to;
        changes.push({
          type: "owner",
          proposalId: p.id,
          prev: b.from,
          next: b.to,
        });
        log(
          p,
          "Kullanıcı devri: " +
            nameOf(b.from) +
            " → " +
            nameOf(b.to) +
            " · " +
            b.reason,
        );
      }
      for (const a of p.actions)
        if (
          a.owner === b.from &&
          !["Tamamlandı", "İptal edildi", "Yapılamadı"].includes(a.status)
        ) {
          a.owner = b.to;
          changes.push({
            type: "action",
            proposalId: p.id,
            actionId: a.id,
            prev: b.from,
            next: b.to,
          });
          log(
            p,
            "Aksiyon devri: " +
              a.title +
              " · " +
              nameOf(b.from) +
              " → " +
              nameOf(b.to),
          );
        }
    }
    for (const r of s.matrix)
      for (const key of ["pre", "operationOwner", "gain", "score"])
        if (r[key] === b.from) {
          r[key] = b.to;
          changes.push({
            type: "matrix",
            operation: r.operation,
            key,
            prev: b.from,
            next: b.to,
          });
        }
    recordTransfer({
      kind: "user",
      from: b.from,
      to: b.to,
      reason: b.reason,
      changes,
    });
    const count = (t: string) => changes.filter((c) => c.type === t).length;
    audit(
      nameOf(b.from) +
        " kullanıcısının işleri " +
        nameOf(b.to) +
        " kullanıcısına devredildi: " +
        count("owner") +
        " öneri, " +
        count("action") +
        " aksiyon, " +
        count("matrix") +
        " matris görevi. " +
        b.reason,
    );
    return {
      proposals: count("owner"),
      actions: count("action"),
      matrixSlots: count("matrix"),
    } as any;
  }
  if (b.action === "releaseUser") {
    // İşten ayrılan (pasife alınan) kişinin açık işleri aynı anda müdürüne, yoksa sistem yöneticisine geçer.
    // Yerine birini seçmek gerekmez; kayıt devir geçmişine yazılır. Matris değişmez: yeni işler ownerFor ile zaten müdüre gider.
    assert(u.role === "admin", "Yetkiniz yok.");
    assert(
      us.some((x) => x.id === b.from) && !validUser(b.from),
      "Kullanıcı pasif değil.",
    );
    const changes: TransferChange[] = [];
    const why = LEFT;
    for (const p of s.proposals) {
      if (CLOSED.includes(p.status)) continue;
      const anon = p.anonymous && isMine(p, b.from);
      if (p.owner === b.from) {
        const next =
          p.status === "Revizyon bekliyor" ? reviser(p) : above(p, b.from);
        if (next && next !== b.from) {
          p.owner = next;
          changes.push({ type: "owner", proposalId: p.id, prev: b.from, next });
          log(
            p,
            anon
              ? "İş " + nameOf(next) + " kişisine geçti."
              : why + ": " + nameOf(b.from) + " → " + nameOf(next),
          );
        }
      }
      for (const a of p.actions)
        if (
          a.owner === b.from &&
          !["Tamamlandı", "İptal edildi", "Yapılamadı"].includes(a.status)
        ) {
          const next = p.owner !== b.from && validUser(p.owner) ? p.owner : above(p, b.from);
          if (!next) continue;
          a.owner = next;
          changes.push({
            type: "action",
            proposalId: p.id,
            actionId: a.id,
            prev: b.from,
            next,
          });
          log(
            p,
            anon
              ? "Aksiyon " + nameOf(next) + " kişisine geçti: " + a.title
              : why + ": " + a.title + " · " + nameOf(b.from) + " → " + nameOf(next),
          );
        }
    }
    recordTransfer({ kind: "user", from: b.from, to: "", reason: why, changes });
    // Ödemesi yapılmamış ödülü varsa karar İK'nındır; sistem yalnız haber verir.
    for (const r of s.rewards || [])
      if (
        ["Onay bekliyor", "Onaylandı"].includes(r.status) &&
        r.recipients.some((x) => x.userId === b.from)
      )
        emit({ type: "reward", proposalId: r.proposalId, text: "left" });
    const proposals = changes.filter((c) => c.type === "owner").length;
    const actions = changes.length - proposals;
    if (changes.length)
      audit(
        why +
          ": " +
          nameOf(b.from) +
          " · " +
          proposals +
          " öneri, " +
          actions +
          " aksiyon üst sorumluya geçti.",
      );
    return { proposals, actions } as any;
  }
  if (b.action === "undoTransfer") {
    // Devri geri alır (toplu devirde aynı batch'teki tüm devirler birlikte).
    // Devirden sonra başka biri tarafından değiştirilmiş kayıtlar atlanır, üzerine yazılmaz.
    const list = (s.transfers || []).filter((x) =>
      b.batch ? x.batch === b.batch : x.id === b.transferId,
    );
    assert(list.length, "Devir kaydı bulunamadı.");
    assert(
      list.every((t) => !t.undone),
      "Bu devir zaten geri alındı.",
    );
    assert(
      u.role === "admin" || list.every((t) => t.actor === u.id),
      "Devri yalnızca yapan kişi veya sistem yöneticisi geri alabilir.",
    );
    // Kişi pasifken işler ona dönerse yeniden sahipsiz kalır: pasife almayla geçen devirde de, önce elle devredilip
    // sonra pasife alınan kişide de (1 Ocak 2027). Bölüm devrinde (matrix) eski sahip tek kişi değildir, denetlenmez.
    assert(
      list.every((t) => !t.from || validUser(t.from)),
      "Kullanıcı hâlâ pasif; işleri geri vermek için önce hesabı aktif yap.",
    );
    let reverted = 0,
      skipped = 0;
    for (const t of list) {
      if (t.merge) {
        // Bölüm önce geri gelir ki öneriler ona dönebilsin.
        const m = t.merge;
        assert(!s.operations.some((x) => adAnahtari(x) === adAnahtari(m.from)), "Aynı adla yeni bir bölüm açılmış; birleştirme geri alınamaz.");
        s.operations.splice(Math.min(m.index, s.operations.length), 0, m.from);
        s.matrix.splice(Math.min(m.index, s.matrix.length), 0, m.row);
        const { [m.from]: _eski, ...kalan } = s.settings?.mergedOperations || {};
        void _eski;
        s.settings = {
          ...(s.settings || {}),
          mergedOperations: kalan,
          ...(s.settings?.campaigns
            ? { campaigns: s.settings.campaigns.map((c) => (m.campaigns.includes(c.id) && c.operation === m.to ? { ...c, operation: m.from } : c)) }
            : {}),
        };
      }
      let r0 = 0,
        s0 = 0;
      for (const c of [...t.changes].reverse()) {
        if (c.type === "matrix") {
          const r = s.matrix.find((x) => x.operation === c.operation);
          if (r && r[c.key!] === c.next) ((r[c.key!] = c.prev), r0++);
          else s0++;
          continue;
        }
        const p = s.proposals.find((x) => x.id === c.proposalId);
        const target: any =
          c.type === "owner" ? p : p?.actions.find((a) => a.id === c.actionId);
        if (
          p &&
          target &&
          target.owner === c.next &&
          !CLOSED.includes(p.status)
        ) {
          target.owner = c.prev;
          if (c.prevOperation && p.operation === c.nextOperation)
            p.operation = c.prevOperation;
          if (c.type === "owner" && t.reason.startsWith("Yönlendirme: "))
            p.forwards = Math.max(0, (p.forwards || 0) - 1) || undefined;
          r0++;
          log(
            p,
            "Devir geri alındı: " +
              (c.type === "action" ? target.title + " · " : "") +
              nameOf(c.next) +
              " → " +
              nameOf(c.prev),
          );
        } else s0++;
      }
      t.undone = { at: now, actor: u.id, reverted: r0, skipped: s0 };
      reverted += r0;
      skipped += s0;
    }
    audit(
      "Devir geri alındı: " +
        reverted +
        " kayıt eski sorumluya döndü" +
        (skipped
          ? ", " + skipped + " kayıt sonradan değiştiği için atlandı"
          : "") +
        ".",
    );
    return { reverted, skipped } as any;
  }
  if (b.action === "defineOrg") {
    // Organizasyon tanımları: departman → müdürlük → (direktörlük) → (genel müdürlük).
    assert(
      u.role === "admin",
      "Tanımları yalnızca sistem yöneticisi değiştirebilir.",
    );
    const o = b.org || {};
    const clean = (v: any) => adDuzelt(v, 80);
    const levels = {
      division: !!o.levels?.division,
      group: !!o.levels?.group && !!o.levels?.division,
    };
    const groups: string[] = [
      ...new Set<string>((o.groups || []).map(clean).filter(Boolean)),
    ];
    const divisions = (o.divisions || [])
      .map((d: any) => ({ name: clean(d.name), group: clean(d.group) }))
      .filter((d: any) => d.name);
    const directorates = (o.directorates || [])
      .map((d: any) => ({ name: clean(d.name), division: clean(d.division) }))
      .filter((d: any) => d.name);
    const departments = (o.departments || [])
      .map((d: any) => ({
        name: clean(d.name),
        directorate: clean(d.directorate),
      }))
      .filter((d: any) => d.name);
    const unique = (a: { name: string }[]) =>
      new Set(a.map((x) => adAnahtari(x.name))).size === a.length;
    assert(
      unique(departments) && unique(directorates) && unique(divisions),
      "Aynı seviyede aynı ad iki kez kullanılamaz.",
    );
    assert(
      departments.every((d: any) =>
        directorates.some((x: any) => x.name === d.directorate),
      ),
      "Her departman tanımlı bir müdürlüğe bağlanmalı.",
    );
    if (levels.division)
      assert(
        directorates.every((d: any) =>
          divisions.some((x: any) => x.name === d.division),
        ),
        "Direktörlük seviyesi açıkken her müdürlük bir direktörlüğe bağlanmalı.",
      );
    if (levels.group)
      assert(
        divisions.every((d: any) => groups.includes(d.group)),
        "Genel müdürlük seviyesi açıkken her direktörlük bir genel müdürlüğe bağlanmalı.",
      );
    const used = us
      .filter((x) => x.active !== 0 && !["director", "gm"].includes(x.role))
      .map((x) => x.department);
    const missing = [...new Set(used)].filter(
      (d) => !departments.some((x: any) => x.name === d),
    );
    assert(
      !missing.length,
      "Aktif kullanıcıların bağlı olduğu departman silinemez: " +
        missing.join(", "),
    );
    s.settings = {
      ...(s.settings || {}),
      org: { departments, directorates, divisions, groups, levels },
    };
    audit(
      "Organizasyon tanımları güncellendi: " +
        departments.length +
        " departman, " +
        directorates.length +
        " müdürlük" +
        (levels.division ? ", " + divisions.length + " direktörlük" : "") +
        (levels.group ? ", " + groups.length + " genel müdürlük" : "") +
        ".",
    );
    return;
  }
  if (b.action === "notifySettings") {
    assert(
      u.role === "admin",
      "Bildirim kurallarını yalnızca sistem yöneticisi değiştirebilir.",
    );
    const disabled = (Array.isArray(b.disabled) ? b.disabled : []).filter(
      (x: any) => NOTIFY_KEYS.includes(x),
    );
    const days = Number(b.escalateAfterDays);
    assert(
      Number.isInteger(days) && days >= 1 && days <= 60,
      "Müdüre bildirim günü 1–60 arasında olmalı.",
    );
    s.settings = {
      ...(s.settings || {}),
      notify: { disabled, escalateAfterDays: days },
    };
    audit(
      "E-posta bildirim kuralları güncellendi" +
        (disabled.length ? " · kapalı: " + disabled.join(", ") : "") +
        ".",
    );
    return;
  }
  if (b.action === "currencySettings") {
    assert(
      u.role === "admin",
      "Bu ayarı yalnızca sistem yöneticisi değiştirebilir.",
    );
    assert(
      CURRENCIES.some(([c]) => c === b.currency),
      "Geçerli bir para birimi seçin.",
    );
    s.settings = { ...(s.settings || {}), currency: b.currency };
    audit(
      "Para birimi " +
        CURRENCIES.find(([c]) => c === b.currency)![1] +
        " olarak ayarlandı.",
    );
    return;
  }
  if (b.action === "gainCheckSettings") {
    assert(
      u.role === "admin",
      "Bu ayarı yalnızca sistem yöneticisi değiştirebilir.",
    );
    const next = validateGainCheck(b);
    const old = gainCheckSettings(s);
    s.settings = {
      ...(s.settings || {}),
      // Başlangıç günü yalnız açılırken yazılır; süre ya da tutar değişince bekleyen kontroller kaybolmaz.
      gainCheck: { ...next, since: next.enabled && !old.enabled ? todayTR() : old.since },
    };
    audit(
      next.enabled
        ? "Kazanç kontrolü açık: " + next.days + " gün sonra, en az " + next.minAmount + "."
        : "Kazanç kontrolü kapatıldı.",
    );
    return;
  }
  if (b.action === "recognitionSettings") {
    assert(
      u.role === "admin",
      "Bu ayarı yalnızca sistem yöneticisi değiştirebilir.",
    );
    s.settings = { ...(s.settings || {}), recognition: !!b.enabled };
    audit("Tanınma ekranı " + (b.enabled ? "açıldı." : "kapatıldı."));
    return;
  }
  if (b.action === "aiSettings") {
    // Paket kontrolü (IVME_EDITION) sunucu rotasında yapılır; burada yalnız kurum ayarı tutulur.
    assert(
      u.role === "admin",
      "Bu ayarı yalnızca sistem yöneticisi değiştirebilir.",
    );
    s.settings = { ...(s.settings || {}), ai: { mcp: !!b.mcp } };
    audit("Yapay zekâ (MCP) erişimi " + (b.mcp ? "açıldı." : "kapatıldı."));
    return;
  }
  if (b.action === "rewardSettings") {
    assert(
      u.role === "admin",
      "Ödül kurallarını yalnızca sistem yöneticisi değiştirebilir.",
    );
    assert(Array.isArray(b.settings?.rules), "Geçersiz istek.");
    let next;
    try {
      next = validateRewardSettings(b.settings, scoringOf(s).grades);
    } catch (e: any) {
      throw new Error(e.message);
    }
    s.settings = { ...(s.settings || {}), rewards: next };
    audit(
      "Ödül kuralları güncellendi (" +
        (next.enabled ? "açık" : "kapalı") +
        ", " +
        next.rules.length +
        " kural).",
    );
    return;
  }
  if (b.action === "rewardDecide" || b.action === "rewardPaid") {
    assert(
      u.role === "reward" || u.role === "admin",
      "Ödül kararını ödül sorumlusu (İK) verir.",
    );
    const r = (s.rewards || []).find((x) => x.id === b.rewardId);
    assert(r, "Ödül kaydı bulunamadı.");
    const rp = s.proposals.find((x) => x.id === r!.proposalId);
    const note = (t: string) => rp && log(rp, t);
    if (b.action === "rewardPaid") {
      assert(
        r!.status === "Onaylandı",
        "Yalnız onaylanmış ödül ödendi işaretlenir.",
      );
      assert(
        /^\d{4}-(0[1-9]|1[0-2])$/.test(b.period || ""),
        "Bordro dönemini YYYY-AA biçiminde girin.",
      );
      // Yanlış yıl ya da ay yazımı bordroda kaybolan ödül demektir (kör test, 29 Aralık 2026): en çok bir ay ileri.
      const [yil, ay] = kurulumGunu().split("-").map(Number);
      assert(
        b.period <= new Date(Date.UTC(yil, ay, 1)).toISOString().slice(0, 7),
        "Bordro dönemi en çok bir ay ileri olabilir.",
      );
      r!.status = "Ödendi";
      r!.payrollPeriod = b.period;
      r!.paidAt = now;
      r!.paidBy = u.id;
      note("Ödül ödendi (bordro dönemi " + b.period + ").");
      emit({ type: "reward", proposalId: r!.proposalId, text: "paid" });
      return;
    }
    assert(r!.status === "Onay bekliyor", "Bu ödül için karar zaten verildi.");
    if (b.decision === "reject") {
      reason();
      r!.status = "Reddedildi";
      r!.note = String(b.reason).slice(0, 500);
      r!.decidedBy = u.id;
      r!.decidedAt = now;
      note("Ödül verilmedi (ödül sorumlusu kararı).");
      emit({ type: "reward", proposalId: r!.proposalId, text: "rejected" });
      return;
    }
    assert(b.decision === "approve", "Karar seçin.");
    // İK değeri değiştirebilir; değişirse gerekçe zorunludur ve paylar yeniden hesaplanır.
    if (
      b.total !== undefined &&
      b.total !== null &&
      Number(b.total) !== r!.total
    ) {
      const total = Number(b.total);
      assert(
        r!.kind !== "gift" && Number.isFinite(total) && total > 0,
        "Geçerli bir değer girin.",
      );
      assert(
        r!.kind !== "salary" || total <= 12,
        "Maaş katı en fazla 12 olabilir.",
      );
      reason();
      const split = (s.settings?.rewards || DEFAULT_REWARD_SETTINGS).split;
      r!.note =
        "Değer " +
        rewardText(r!.kind, r!.total) +
        " → " +
        rewardText(r!.kind, total) +
        ": " +
        String(b.reason).slice(0, 400);
      r!.total = total;
      r!.recipients = shares(
        r!.kind,
        total,
        r!.recipients.map((x) => x.userId),
        split,
      );
    } else if (b.reason) r!.note = String(b.reason).slice(0, 500);
    r!.status = "Onaylandı";
    r!.decidedBy = u.id;
    r!.decidedAt = now;
    note("Ödül onaylandı (ödül sorumlusu).");
    emit({ type: "reward", proposalId: r!.proposalId, text: "approved" });
    return;
  }
  if (b.action === "defineList") {
    assert(
      u.role === "admin",
      "Tanımları yalnızca sistem yöneticisi değiştirebilir.",
    );
    const key = b.key as ListKey;
    assert(Object.keys(LIST_META).includes(key), "Liste tanınmadı.");
    const { items, renames } = validateList(
      key,
      b.items,
      listOf(s, key),
      s.proposals,
    );
    // Kayıtlar maddenin adını taşır: yeniden adlandırma eski kayıtlara da uygulanır.
    const changed = applyRenames(s.proposals, key, renames);
    s.settings = {
      ...(s.settings || {}),
      lists: { ...(s.settings?.lists || {}), [key]: items },
    };
    audit(
      LIST_META[key].title +
        " güncellendi" +
        (renames.length
          ? " · yeniden adlandırılan: " +
            renames.map((r) => r.from + " → " + r.to).join(", ") +
            " (" +
            changed +
            " kayıt)"
          : "") +
        ".",
    );
    return;
  }
  if (b.action === "defineScoring") {
    assert(
      u.role === "admin",
      "Tanımları yalnızca sistem yöneticisi değiştirebilir.",
    );
    const scoring = validateScoring(b.scoring);
    // Ödül kuralı bir sınıfa bağlıysa o sınıf tablodan silinemez (kural hiç uygulanmaz hâle gelirdi).
    const orphan = (s.settings?.rewards?.rules || []).find(
      (r) => r.minGrade && !scoring.grades.some((g) => g.name === r.minGrade),
    );
    assert(
      !orphan,
      orphan
        ? 'Ödül kuralı "' +
            orphan.label +
            '" ' +
            orphan.minGrade +
            " sınıfını kullanıyor; önce ödül kuralını değiştirin."
        : "",
    );
    s.settings = { ...(s.settings || {}), scoring };
    audit(
      "Puan tablosu güncellendi · tavanlar: " +
        scoring.criteria.map((c) => c.name + " " + c.max).join(", ") +
        " · sınıflar: " +
        scoring.grades.map((g) => g.name + " ≥ " + g.min).join(", ") +
        ".",
    );
    return;
  }
  if (b.action === "defineTargetDays") {
    assert(
      u.role === "admin",
      "Tanımları yalnızca sistem yöneticisi değiştirebilir.",
    );
    const targetDays = validateTargetDays(b.targetDays);
    // Gün sayımı (takvim / iş günü) ve tatil listesi aynı ekranda kaydedilir; gönderilmezse eski ayar kalır.
    const dayCount =
      b.dayCount !== undefined
        ? validateDayCount(b.dayCount)
        : s.settings?.dayCount;
    s.settings = {
      ...(s.settings || {}),
      targetDays,
      ...(dayCount ? { dayCount } : {}),
    };
    applyTargetDays(s);
    audit(
      "Aşama hedef süreleri güncellendi" +
        (dayCount
          ? " · gün sayımı: " +
            (dayCount.mode === "is"
              ? "iş günü (" + (dayCount.holidays || []).length + " tatil günü)"
              : "takvim günü")
          : "") +
        ".",
    );
    return;
  }
  if (b.action === "defineCampaigns") {
    assert(
      u.role === "admin",
      "Kampanyaları yalnızca sistem yöneticisi tanımlayabilir.",
    );
    // Alanı eksik istek listeyi boşaltmasın; boş liste bilerek gönderilir.
    assert(Array.isArray(b.campaigns), "Geçersiz istek.");
    const list: any[] = b.campaigns;
    assert(list.length <= 50, "En fazla 50 kampanya tanımlanabilir.");
    kimlikTekrari(list);
    const campaigns: Campaign[] = list.map((c) => {
      const title = String(c.title || "")
        .trim()
        .slice(0, 80);
      assert(gorunen(title).length >= 3, "Kampanya adı en az 3 karakter olmalı.");
      assert(
        gunGecerli(c.start) && gunGecerli(c.end) && c.start <= c.end,
        title + ": başlangıç ve bitiş tarihini kontrol edin.",
      );
      assert(
        !c.category || activeNames(s, "categories").includes(c.category),
        title + ": iyileştirme alanı geçersiz.",
      );
      assert(
        !c.operation || s.operations.includes(c.operation),
        title + ": bölüm geçersiz.",
      );
      return {
        id:
          typeof c.id === "string" && /^[a-z0-9-]{4,40}$/.test(c.id)
            ? c.id
            : "k-" + crypto.randomUUID().slice(0, 8),
        title,
        description:
          String(c.description || "")
            .trim()
            .slice(0, 500) || undefined,
        start: c.start,
        end: c.end,
        category: c.category || undefined,
        operation: c.operation || undefined,
        reward:
          String(c.reward || "")
            .trim()
            .slice(0, 200) || undefined,
      };
    });
    const kept = new Set(campaigns.map((c) => c.id));
    const used = (s.settings?.campaigns || []).filter(
      (c) => !kept.has(c.id) && s.proposals.some((p) => p.campaign === c.id),
    );
    assert(
      !used.length,
      used.map((c) => c.title).join(", ") +
        " kampanyasına bağlı öneri var; silmek yerine bitiş tarihini değiştirin.",
    );
    s.settings = { ...(s.settings || {}), campaigns };
    audit("Öneri kampanyaları güncellendi: " + campaigns.length + " kampanya.");
    return;
  }
  if (b.action === "defineSynonyms") {
    assert(
      u.role === "admin",
      "Tanımları yalnızca sistem yöneticisi değiştirebilir.",
    );
    assert(Array.isArray(b.synonyms), "Geçersiz istek.");
    const groups: string[][] = b.synonyms
      .map((g: any) => [
        ...new Set<string>(
          (Array.isArray(g) ? g : [])
            .map((w: any) =>
              String(w || "")
                .trim()
                .toLocaleLowerCase("tr")
                .slice(0, 40),
            )
            .filter(Boolean),
        ),
      ])
      .filter((g: string[]) => g.length >= 2);
    assert(
      groups.length <= 200,
      "En fazla 200 eş anlamlı grubu tanımlanabilir.",
    );
    s.settings = { ...(s.settings || {}), synonyms: groups };
    audit("Eş anlamlı listesi güncellendi: " + groups.length + " grup.");
    return;
  }
  if (b.action === "defineLocations") {
    assert(
      u.role === "admin",
      "Tanımları yalnızca sistem yöneticisi değiştirebilir.",
    );
    assert(Array.isArray(b.locations), "Geçersiz istek.");
    // Harf ve boşluk farkıyla yazılan ikinci ad eklenmez; ilk yazım kalır.
    const gorulen = new Set<string>();
    const list: string[] = b.locations
      .map((x: any) => adDuzelt(x, 80))
      .filter((x: string) => x && !gorulen.has(adAnahtari(x)) && gorulen.add(adAnahtari(x)));
    assert(list.length <= 300, "En fazla 300 lokasyon tanımlanabilir.");
    s.settings = { ...(s.settings || {}), locations: list };
    audit("Lokasyon listesi güncellendi: " + list.length + " lokasyon.");
    return;
  }
  if (b.action === "orgSettings") {
    assert(
      u.role === "admin",
      "Kurum bilgilerini yalnızca sistem yöneticisi değiştirebilir.",
    );
    const name = String(b.orgName || "").trim();
    assert(
      gorunen(name).length >= 2 && name.length <= 60,
      "Kurum/birim adı 2–60 karakter olmalı.",
    );
    s.settings = { ...(s.settings || {}), orgName: name };
    audit("Kurum adı güncellendi: " + name);
    return;
  }
  if (b.action === "reportSettings") {
    assert(
      u.role === "admin",
      "Rapor ayarlarını yalnızca sistem yöneticisi değiştirebilir.",
    );
    const disabled = Array.isArray(b.disabledReports)
      ? b.disabledReports
      : null;
    assert(
      disabled && disabled.every((x: any) => REPORT_IDS.includes(x)),
      "Geçersiz rapor seçimi.",
    );
    const before = s.settings?.disabledReports || [];
    s.settings = {
      ...(s.settings || {}),
      disabledReports: Array.from(new Set(disabled as string[])),
    };
    const name = (id: string) => REPORTS.find((r) => r.id === id)?.title || id;
    const off = disabled!.filter((x: string) => !before.includes(x)).map(name);
    const on = before.filter((x) => !disabled!.includes(x)).map(name);
    audit(
      "Durum panosu ayarı: " +
        [
          off.length ? "pasif: " + off.join(", ") : "",
          on.length ? "aktif: " + on.join(", ") : "",
        ]
          .filter(Boolean)
          .join(" · "),
    );
    return;
  }
  const p = s.proposals.find((p) => p.id === b.id);
  assert(p, "Öneri bulunamadı.");
  if (!p) return;
  const ctx = { users: us, matrix: s.matrix, org: s.settings?.org };
  const admin = u.role === "admin",
    manager = managesProposal(p, u, ctx);
  // Revizyonda öneri öneren kişidedir ama o yalnız metni düzeltip geri gönderir (resubmit); destek birimi seçmek,
  // talep numarası girmek gibi sorumlu işlemleri değerlendiricinindir.
  const responsible =
    admin || (p.owner === u.id && p.status !== "Revizyon bekliyor");
  // Kayıt açıkken başka sekmede ya da başka birince ilerletilmiş olabilir: "bu aşamada verilemez" tek başına nedenini söylemez.
  const degerlendirmede = (m: string) => {
    // Ön değerlendirici kararından sonra öneriyi görmez, ama kararını kendisi verdiyse nedenini yine öğrenir.
    const taniyor = canSee(p, u, ctx) || p.history.some((h) => h.actor === u.id);
    if (taniyor && ![STAGES[0], STAGES[1]].includes(p.status))
      throw new Error(m + " Öneri artık “" + p.status + "” aşamasında; başka biri ya da başka bir sekme işlem yapmış olabilir.");
    assert(responsible, "Yetkiniz yok.");
    assert([STAGES[0], STAGES[1]].includes(p.status), m);
  };
  if (b.action === "cancel") {
    assert(admin || manager, "İptal yetkiniz yok.");
    assert(
      !["Reddedildi", "İptal edildi", NOT_IMPLEMENTED].includes(p.status),
      "Kayıt zaten kapalı.",
    );
    // Ödenmiş ödülün dayanağı ortadan kalkmaz (IVM-03, 24 Aralık 2026): geri alma zaten kapalıydı, iptal açık kalmıştı.
    assert(
      !(s.rewards || []).some((r) => r.proposalId === p.id && r.status === "Ödendi"),
      "Ödülü ödenmiş öneri iptal edilemez.",
    );
    reason();
    cancelRewards(p, "Öneri iptal edildi.");
    for (const a of [...p.actions, ...p.support])
      if (a.status !== "Tamamlandı") a.status = "İptal edildi";
    if (p.gain) p.gain.valid = false;
    if (p.score) p.score.valid = false;
    setStage(p, "İptal edildi");
    log(p, "İptal gerekçesi: " + b.reason);
    emit({ type: "cancelled", proposalId: p.id, to: s.matrix.find((r) => r.operation === p.operation)?.operationOwner, text: String(b.reason).slice(0, 500) });
    return;
  }
  // Öneren kendi önerisini ön değerlendirme başlamadan geri çeker ya da düzeltir (IVM-05, 24 Aralık 2026): yanlış ya da
  // iki kez girilen öneri değerlendiriciye iş çıkarmasın. Kayıt silinmez; yönetici iptal edilen öneriyi geri alabilir.
  if (b.action === "withdraw") {
    assert([p.author, p.enteredBy].includes(u.id), "Bu öneriyi geri çekme yetkiniz yok.");
    assert(ownerCanChange(p, u.id), "Öneri artık geri çekilemez: değerlendirme başladı. Yorum yazarak değerlendirene bildir.");
    const why = String(b.reason || "").trim().slice(0, 500);
    setStage(p, "İptal edildi");
    log(p, "Öneri geri çekildi" + (why ? ": " + why : "."));
    return;
  }
  if (b.action === "editOwn") {
    assert([p.author, p.enteredBy].includes(u.id), "Bu öneriyi düzeltme yetkiniz yok.");
    assert(ownerCanChange(p, u.id), "Öneri artık düzeltilemez: değerlendirme başladı. Yorum yazarak değerlendirene bildir.");
    const title = String(b.title || "").trim().slice(0, 200),
      problem = String(b.problem || "").trim().slice(0, 6000),
      solution = String(b.solution || "").trim().slice(0, 6000);
    assert(gorunen(title).length >= 5, "Başlık en az 5 karakter olmalı.");
    assert(gorunen(problem).length >= MIN_METIN, "Mevcut durumu en az 5 karakterle açıklayın.");
    assert(gorunen(solution).length >= 5, "Çözüm önerisini açıklayın.");
    const old = [
      title !== p.title && "Önceki başlık: " + p.title,
      problem !== p.problem && "Önceki mevcut durum: " + p.problem,
      solution !== p.solution && "Önceki çözüm: " + p.solution,
    ].filter(Boolean);
    assert(old.length, "Öneride değişiklik yok.");
    log(p, "Öneri düzeltildi. " + old.join(" · "));
    p.title = title;
    p.problem = problem;
    p.solution = solution;
    return;
  }
  if (b.action === "rollback") {
    assert(admin || manager, "Geri alma yetkiniz yok.");
    reason();
    const target = STAGES.indexOf(b.target);
    const n = STAGES.indexOf(p.status);
    const last =
      n >= 0
        ? n - 1
        : STAGES.indexOf(
            p.status === "Revizyon bekliyor"
              ? p.revisionTarget || STAGES[0]
              : p.status === "Kazanç düzeltmesi bekliyor"
                ? STAGES[4]
                : p.lastActiveStage || STAGES[0],
          );
    assert(
      target >= 0 && target < 7 && target <= last,
      "Yalnızca daha önce ulaşılan bir aşamaya dönülebilir.",
    );
    assert(
      !(s.rewards || []).some(
        (r) => r.proposalId === p.id && r.status === "Ödendi",
      ),
      "Ödülü ödenmiş öneri geri alınamaz.",
    );
    cancelRewards(p, "Öneri " + b.target + " aşamasına geri alındı.");
    if (p.gain) {
      p.gain.previous = [
        ...(p.gain.previous || []),
        { ...p.gain, previous: undefined },
      ];
      // Yeniden onaylanan kazanç yeniden kontrol edilir; eski sonuç önceki kayıtta durur.
      delete p.gain.check;
      if (target <= 4) {
        p.gain.approved = false;
        p.gain.valid = false;
      } else if (target === 5) p.gain.approved = false;
      // Puanlama'ya dönüşte yalnız puan yenilenir; kazanç onayı hedef aşamadan önce alındı, geçerli kalır. İptal onu
      // geçersiz saymıştı: geri açılmayınca öneri yeniden tamamlanıyor, onaylı kazancı raporlardan ve ödülden düşüyordu.
      else if (p.gain.approved) p.gain.valid = true;
    }
    if (p.score) p.score.valid = false;
    p.safety = undefined;
    p.revisionTarget = undefined;
    // Uygulama aşamalarına (ya da öncesine) dönen hızlı kaizen artık normal akıştadır.
    if (p.quickKaizen && target <= 3) {
      p.quickKaizen = undefined;
      log(p, "Hızlı kaizen işareti kaldırıldı: öneri uygulama aşamalarından geçecek.");
    }
    setStage(p, b.target);
    log(p, "Geri alma gerekçesi: " + b.reason);
    return;
  }
  // Ortak öneren (29 Aralık 2026 kararı, 19 Aralık'taki onay adımının yerine): eklenen kişiye haber gider, onay istenmez.
  // Yer almadıysa kendini çıkarır (ödül ve "kendi önerisi" sayımı dahil).
  if (b.action === "coAuthorAnswer") {
    assert(
      (p.coAuthors || []).includes(u.id),
      "Bu önerinin ortak önerenleri arasında değilsin.",
    );
    assert(b.answer === "no", "Yanıt geçersiz.");
    // Ödül kaydı kişileri o anki listeden alır; ödül oluştuktan sonra listeden çıkmak ödülü sessizce değiştirmez.
    assert(
      !(s.rewards || []).some(
        (r) => r.proposalId === p.id && r.status !== "İptal edildi" && r.status !== "Reddedildi",
      ),
      "Bu önerinin ödülü oluşturuldu; listeden çıkmak için sistem yöneticisine yaz.",
    );
    p.coAuthors = (p.coAuthors || []).filter((id) => id !== u.id);
    p.coAuthorAck = (p.coAuthorAck || []).filter((id) => id !== u.id);
    log(p, "Öneride yer almadığını bildirdi, ortak önerenlerden çıktı: " + nameOf(u.id));
    emit({ type: "coAuthorLeft", proposalId: p.id });
    return;
  }
  if (b.action === "comment") {
    assert(canSee(p, u, ctx), "Bu öneriye yorum yazma yetkiniz yok.");
    const text = String(b.text || "").trim();
    assert(gorunen(text).length >= 2, "Mesajınızı yazın.");
    p.comments = [
      ...(p.comments || []),
      { at: now, actor: u.id, text: text.slice(0, 2000) },
    ];
    emit({ type: "comment", proposalId: p.id, text: text.slice(0, 300) });
    return;
  }
  if (b.action === "safetyAck") {
    assert(
      p.status === SAFETY && p.safety && (admin || p.safety.to === u.id),
      "Yetkiniz yok.",
    );
    assert(!p.safety!.done, "Bu risk zaten kapatıldı.");
    reason();
    p.safety!.done = { by: u.id, at: now, note: String(b.reason).slice(0, 500) };
    log(p, "İSG ilgilendi: " + b.reason);
    emit({ type: "safetyDone", proposalId: p.id, text: b.reason });
    return;
  }
  // Kazanç kontrolü tamamlanmış kayıtta yapılır. Onaylı tutar, puan ve ödül değişmez; ölçülen sonuç yanına yazılır.
  if (b.action === "gainCheck") {
    const due = gainCheckDue(p, s, us);
    assert(due, "Bu kazancın kontrol günü gelmedi ya da kontrolü yapıldı.");
    assert(admin || due!.owner === u.id, "Kazanç kontrolü yetkiniz yok.");
    assert(
      GAIN_CHECK_RESULTS.includes(b.result),
      "Sonucu seçin: sürüyor, azaldı ya da kayboldu.",
    );
    const approved = Number(p.gain.amount);
    const amount = b.result === "Kayboldu" ? 0 : Number(b.amount);
    assert(
      Number.isFinite(amount) && (b.result === "Kayboldu" || amount > 0),
      "Bugün ölçülen tutarı yazın.",
    );
    assert(
      b.result !== "Azaldı" || amount < approved,
      "Azaldı seçildiyse tutar onaylanan tutardan küçük olmalı.",
    );
    assert(
      b.result !== "Sürüyor" || amount >= approved,
      "Tutar onaylanandan küçükse sonuç “Azaldı” olmalı.",
    );
    const note = String(b.note || "").trim();
    assert(gorunen(note).length >= 10, "Nasıl ölçtüğünü en az 10 karakterle yazın.");
    p.gain.check = { result: b.result, amount, note: note.slice(0, 1000), by: u.id, at: now };
    log(p, "Kazanç kontrolü: " + b.result + ".");
    return;
  }
  // Tamamlanan öneriye "sonra" fotoğrafı sonradan da eklenir (kör test, 29 Aralık 2026).
  assert(
    !CLOSED.includes(p.status) || (b.action === "addAttachment" && p.status === STAGES[7]),
    "Kapalı kayıtta işlem yapılamaz.",
  );
  // Ön değerlendirici yanlış bölümü ya da alanı kendisi düzeltir; yönlendirme hakkı harcanmaz (29 Aralık 2026 kararı).
  if (b.action === "correct") {
    assert(responsible && p.status === STAGES[0], "Bölüm ve alan yalnız ön değerlendirmede, sorumlusunca düzeltilir.");
    const op = String(b.operation || p.operation),
      cat = String(b.category || p.category);
    assert(s.operations.includes(op), "Bölüm seçin.");
    assert(cat === p.category || activeNames(s, "categories").includes(cat), "Öneri sınıfını listeden seçin.");
    assert(op !== p.operation || cat !== p.category, "Bölüm ve alan aynı; değişiklik yok.");
    p.reviewed = true;
    if (cat !== p.category) {
      log(p, "İyileştirme alanı düzeltildi: " + p.category + " → " + cat);
      p.category = cat;
      delete p.subcategory;
    }
    if (op !== p.operation) {
      const prev = p.owner,
        prevOperation = p.operation;
      p.operation = op;
      const next = ownerFor(p, p.status);
      log(p, "Bölüm düzeltildi: " + prevOperation + " → " + op + (next !== prev ? " · Sorumlu: " + nameOf(next) : ""));
      if (next !== prev) {
        p.owner = next;
        recordTransfer({
          kind: "proposal",
          from: prev,
          to: next,
          reason: "Bölüm düzeltildi",
          changes: [{ type: "owner", proposalId: p.id, prev, next, prevOperation, nextOperation: op }],
        });
      }
    }
    return { owner: p.owner };
  }
  // Yaygınlaştırma bilgisini bölüm sorumlusu girer; puanlayan görerek puan verir (29 Aralık 2026 kararı).
  if (b.action === "spread") {
    const sorumlu = s.matrix.find((r) => r.operation === p.operation)?.operationOwner;
    assert(admin || [p.evaluator, sorumlu].includes(u.id), "Yaygınlaştırma bilgisini bölüm sorumlusu girer.");
    assert(
      [STAGES[3], STAGES[4], STAGES[5], STAGES[6], "Kazanç düzeltmesi bekliyor"].includes(p.status),
      "Yaygınlaştırma uygulama başladıktan sonra, puanlamaya kadar yazılır.",
    );
    const ops: string[] = Array.isArray(b.operations) ? Array.from(new Set(b.operations.map(String))) : [];
    assert(ops.every((x) => s.operations.includes(x) && x !== p.operation), "Önerinin kendi bölümü dışındaki bölümleri listeden seçin.");
    const note = String(b.note || "").trim().slice(0, 500);
    p.spread = { operations: ops, ...(note ? { note } : {}), by: u.id, at: now };
    log(p, ops.length ? "Yaygınlaştırma: " + ops.join(", ") + (note ? " · " + note : "") : "Yaygınlaştırma: başka bölümde uygulanmadı.");
    return;
  }
  // Fikre destek (18.12.2026 saha kararı) kaldırıldı: öneri sayısı ve puanlama dışında bir oy alanı istenmedi.
  // Eski kayıtlardaki destek listesi silinmez ama hiçbir yere gönderilmez (endorseView) ve yeni destek alınmaz.
  assert(b.action !== "endorse", "Fikre destek kaldırıldı.");
  if (b.action === "forward") {
    assert(responsible, "Yönlendirme yetkiniz yok.");
    assert(
      [STAGES[0], STAGES[1]].includes(p.status),
      "Yönlendirme değerlendirme aşamalarında yapılabilir.",
    );
    reason();
    const prev = p.owner;
    const prevOperation = p.operation;
    if (b.toUser) {
      assert(
        canEvaluate(
          us.find((x) => x.id === b.toUser) as any,
          p.status,
          s.matrix,
        ),
        "Bu aşamada değerlendirme yetkisi olan bir kişi seçin.",
      );
      // Anonim öneride bu uyarı yazanı ele verirdi; orada karar anındaki denetim yeter.
      assert(
        p.anonymous || !isMine(p, b.toUser),
        "Öneri, öneriyi yazan kişiye yönlendirilemez.",
      );
    }
    // Karar verilmeden dolaşan öneri üçüncü yönlendirmede sorumlunun üstüne geçer. Yönetici istediğine verebilir.
    const top =
      (p.forwards || 0) >= MAX_FORWARDS &&
      !admin &&
      !MANAGER_ROLES.includes(u.role)
        ? above(p, prev)
        : undefined;
    if (!b.toUser) {
      assert(s.operations.includes(b.operation), "Bölüm seçin.");
      assert(b.operation !== prevOperation, "Öneri zaten bu bölümde. Başka bir bölüm ya da kişi seçin.");
    }
    if (top) {
      // Karar üste geçse de seçilen bölüm kaybolmaz.
      if (!b.toUser) p.operation = b.operation;
      p.owner = top;
    } else if (b.toUser) {
      // Kişiye yönlendirme: bölüm aynı kalır, değerlendirme başka bir kişiye verilir.
      assert(
        validUser(b.toUser) && b.toUser !== p.owner,
        "Yönlendirilecek aktif ve farklı bir kişi seçin.",
      );
      p.owner = b.toUser;
    } else {
      p.operation = b.operation;
      p.owner = ownerFor(p, p.status);
    }
    log(
      p,
      "Yönlendirildi: " +
        nameOf(prev) +
        " → " +
        nameOf(p.owner) +
        (b.toUser ? "" : " · Bölüm: " + p.operation) +
        (top
          ? " · Karar verilmeden " +
            MAX_FORWARDS +
            " kez yönlendirildiği için karar üst sorumluya geçti"
          : "") +
        " · " +
        b.reason,
    );
    p.reviewed = true;
    // Hak, öneri başka birine geçince harcanır; aynı kişinin baktığı bölümler arasında düzeltme sayılmaz.
    if (p.owner === prev) return;
    p.forwards = (p.forwards || 0) + 1;
    recordTransfer({
      kind: "proposal",
      from: prev,
      to: p.owner,
      reason: "Yönlendirme: " + b.reason,
      changes: [
        {
          type: "owner",
          proposalId: p.id,
          prev,
          next: p.owner,
          ...(prevOperation !== p.operation
            ? { prevOperation, nextOperation: p.operation }
            : {}),
        },
      ],
    });
    return;
  }
  if (b.action === "transfer") {
    assert(admin || manager, "Devir yetkiniz yok.");
    reason();
    assert(validUser(b.owner), "Aktif kullanıcı seçin.");
    assert(b.batch || b.owner !== p.owner, "İş zaten bu kişide. Başka birini seçin.");
    assert(
      ![STAGES[0], STAGES[1]].includes(p.status) ||
        canEvaluate(
          us.find((x) => x.id === b.owner) as any,
          p.status,
          s.matrix,
        ),
      "Bu aşamada değerlendirme yetkisi olan bir kişi seçin.",
    );
    if (p.status === STAGES[5]) gainSecondEye(p, b.owner);
    const old = p.owner;
    p.owner = b.owner;
    log(
      p,
      "İş devredildi: " +
        nameOf(old) +
        " → " +
        nameOf(p.owner) +
        " · " +
        b.reason,
    );
    recordTransfer({
      kind: b.batch ? "bulk" : "proposal",
      from: old,
      to: b.owner,
      reason: b.reason,
      changes: [{ type: "owner", proposalId: p.id, prev: old, next: b.owner }],
      ...(b.batch ? { batch: String(b.batch) } : {}),
    });
    return;
  }
  if (b.action === "revision") {
    degerlendirmede("Bu aşamada revizyon istenemez.");
    reason();
    p.revisionTarget = p.status;
    p.stageLog = [
      ...(p.stageLog || []),
      { stage: p.status, from: p.stageAt, to: now },
    ];
    p.status = "Revizyon bekliyor";
    p.owner = reviser(p);
    p.stageAt = now;
    log(p, "Revizyon istendi: " + b.reason);
    emit({ type: "revision", proposalId: p.id, text: b.reason });
    return;
  }
  if (b.action === "resubmit") {
    assert([p.author, p.owner, p.enteredBy].includes(u.id) || admin, "Yetkiniz yok.");
    assert(p.status === "Revizyon bekliyor", "Kayıt revizyonda değil.");
    assert(
      gorunen(b.problem).length >= MIN_METIN && gorunen(b.solution).length >= MIN_METIN,
      "Açıklamaları tamamlayın.",
    );
    // Değerlendirici çoğu zaman fotoğraf ister; revizyonda da eklenebilmeli.
    const files = Array.isArray(b.attachments) ? b.attachments : [];
    assert(
      files.length <= 3 &&
        files.every(
          (a: any) =>
            a?.name &&
            /^data:(image\/(png|jpeg|webp)|application\/pdf);base64,/.test(
              a.data,
            ) &&
            a.data.length < 700000,
        ),
      "En fazla 3 adet, her biri 500 KB altında PNG/JPG/WebP/PDF eklenebilir.",
    );
    assert(
      !files.length || p.attachments.length + files.length <= MAX_REVISION_FILES,
      "Bu öneride revizyonla birlikte en fazla 5 ek olabilir.",
    );
    assert(
      !files.length ||
        filesTotal(p.attachments) + filesTotal(files) <= MAX_FILES_TOTAL,
      "Dosyalar toplamda çok büyük. Daha küçük bir PDF seç ya da daha az dosya ekle.",
    );
    for (const a of files)
      p.attachments.push({
        name: String(a.name).slice(0, 120),
        data: a.data,
        kind: /^data:image\//.test(a.data) ? "before" : "",
        at: now,
        by: u.id,
      });
    assert(
      files.length || b.problem.trim() !== p.problem.trim() || b.solution.trim() !== p.solution.trim(),
      "Öneride değişiklik yok. İstenen düzeltmeyi yapın ya da dosya ekleyin.",
    );
    if (files.length) log(p, "Revizyonda dosya eklendi: " + files.length);
    log(
      p,
      "Öneri revize edildi. Önceki mevcut durum: " +
        p.problem +
        " · Önceki çözüm: " +
        p.solution,
    );
    p.problem = b.problem;
    p.solution = b.solution;
    setStage(p, p.revisionTarget || STAGES[0]);
    p.revisionTarget = undefined;
    return;
  }
  if (b.action === "duplicate") {
    // Mükerrer kararı: insan verir, gerekçe zorunlu; eski kayıtla bağlantı iki yönlü saklanır.
    degerlendirmede("Bu aşamada mükerrer kararı verilemez.");
    reason();
    const original = s.proposals.find((x) => x.id === b.of);
    assert(
      original && original.id !== p.id,
      "Bağlanacak önceki öneriyi seçin.",
    );
    p.duplicateOf = original!.id;
    original!.duplicates = [
      ...new Set([...(original!.duplicates || []), p.id]),
    ];
    p.rejectReason = "Mükerrer öneri";
    if (p.gain) p.gain.valid = false;
    if (p.score) p.score.valid = false;
    const old = p.status;
    setStage(p, "Reddedildi");
    log(
      p,
      old +
        " ret gerekçesi: Mükerrer öneri · " +
        original!.id +
        " ile aynı konu · " +
        b.reason,
    );
    log(original!, "Mükerrer öneri bağlandı: " + p.id);
    emit({
      type: "rejected",
      proposalId: p.id,
      text: original!.id + " ile aynı konu. " + b.reason,
    });
    return;
  }
  if (b.action === "safety") {
    assert(
      (responsible || manager) && [STAGES[0], STAGES[1]].includes(p.status),
      "Acil risk yalnız değerlendirme aşamasında işaretlenir.",
    );
    reason();
    setStage(p, SAFETY);
    p.safety = {
      to: s.settings?.safetyOfficer || "",
      by: u.id,
      at: now,
      note: String(b.reason).slice(0, 500),
    };
    log(p, "Acil güvenlik riski olarak İSG'ye iletildi: " + b.reason);
    emit({ type: "safety", proposalId: p.id, text: b.reason });
    return;
  }
  if (b.action === "reject") {
    degerlendirmede("Bu aşamada ret verilemez.");
    reason();
    assert(
      !b.reasonCode || activeNames(s, "rejectReasons").includes(b.reasonCode),
      "Geçerli bir ret nedeni seçin.",
    );
    assert(b.reasonCode !== "Mükerrer öneri", "Hangi önerinin tekrarı olduğunu yaz (öneri numarası).");
    const old = p.status;
    if (p.gain) p.gain.valid = false;
    if (p.score) p.score.valid = false;
    if (b.reasonCode) p.rejectReason = b.reasonCode;
    setStage(p, "Reddedildi");
    log(
      p,
      old +
        " ret gerekçesi: " +
        (b.reasonCode ? b.reasonCode + " · " : "") +
        b.reason,
    );
    emit({ type: "rejected", proposalId: p.id, text: b.reason });
    return;
  }
  if (b.action === "accept") {
    degerlendirmede("Bu aşamada kabul verilemez.");
    notOwnProposal();
    if (p.status === STAGES[0]) {
      // Aynı bölümde çok benzer öneri varken kabul, "aynı konu mu" kararı verilmeden geçmez.
      const twins = possibleDuplicates(
        p,
        s.proposals,
        s.settings?.synonyms || [],
      );
      if (twins.length) {
        const why = typeof b.notDuplicate === "string" ? b.notDuplicate.trim() : "";
        assert(
          gorunen(why).length >= 5,
          "Aynı bölümde çok benzer öneri var: " +
            twins.map((h) => h.proposal.id).join(", ") +
            ". Mükerrer işaretle ya da neden farklı olduğunu yaz.",
        );
        p.notDuplicate = {
          of: [
            ...(p.notDuplicate?.of || []),
            ...twins.map((h) => h.proposal.id),
          ],
          reason: why.slice(0, 500),
          by: u.id,
          at: now,
        };
        log(
          p,
          "Benzer önerilerden farklı bulundu: " +
            twins.map((h) => h.proposal.id).join(", ") +
            " · " +
            why.slice(0, 500),
        );
      }
    }
    if (p.status === STAGES[1]) {
      p.evaluator = u.id;
      assert(validUser(u.manager), "Değerlendiricinin müdürü tanımlı değil. Kullanıcılar › Düzenle'den bu kişiye başka bir aktif kullanıcıyı yönetici seçin; kazancın ikinci onayını o verir.");
      const tip = String(b.proposalType || "");
      assert(!tip || activeNames(s, "proposalTypes").includes(tip), "Öneri tipini listeden seçin.");
      if (tip) {
        p.proposalType = tip;
        log(p, "Öneri tipi: " + tip);
      }
    }
    // Hızlı kaizen: öneren "zaten uyguladım" dediyse bölüm sorumlusu kabulde açıkça seçer: uygulandığını
    // gördüyse aksiyon planlama ve uygulama atlanır, öneri kazanç girişine geçer; görmediyse normal akış.
    // Kazanç girişi, müdür onayı ve puanlama atlanmaz (kullanıcı kararı 17.12.2026, karar dosyası K2 seçenek b).
    let skip = false;
    if (p.status === STAGES[1] && p.alreadyImplemented) {
      assert(
        b.implemented === true || b.implemented === false,
        "Öneren zaten uyguladığını söylüyor: uygulamayı yerinde gördünüz mü? Birini seçin.",
      );
      skip = b.implemented === true;
    }
    if (skip) {
      p.quickKaizen = { at: now, by: u.id };
      log(
        p,
        "Hızlı kaizen: uygulama yerinde doğrulandı; aksiyon planlama ve uygulama aşamaları atlandı.",
      );
      setStage(p, STAGES[4]);
    } else {
      if (p.status === STAGES[1] && p.alreadyImplemented)
        log(p, "Hızlı kaizen doğrulanmadı: öneri normal akışla ilerliyor.");
      setStage(p, p.status === STAGES[0] ? STAGES[1] : STAGES[2]);
    }
    if (typeof b.note === "string" && b.note.trim())
      log(p, "Kabul notu: " + b.note.trim().slice(0, 1000));
    return;
  }
  // Kazanç girişinde iş başka birine geçmiş olabilir; aksiyonları yine değerlendiren düzeltir.
  const actionLead =
    responsible || (p.status === STAGES[4] && p.evaluator === u.id);
  if (b.action === "addAction") {
    assert(
      (responsible && [STAGES[2], STAGES[3]].includes(p.status)) ||
        (actionLead && p.status === STAGES[4] && !p.quickKaizen),
      "Aksiyon ekleme yetkiniz yok.",
    );
    assert(
      b.title?.trim() &&
        validUser(b.owner) &&
        /^\d{4}-\d{2}-\d{2}$/.test(b.due),
      "İş, sorumlu ve hedef tarih zorunlu.",
    );
    isKontrol(b);
    // Plan ileriye yapılır (19 Aralık 2026 kararı B): yeni aksiyon doğduğu an "Gecikti" sayılmasın. Eski öneri
    // aktarımı bu komuttan geçmez, eski tarihleri korunur; düzenlemede (editWork) tarih gerekçeyle değişir.
    assert(b.due >= todayTR(), "Yeni aksiyonun hedef tarihi bugünden önce olamaz.");
    p.actions.push({
      id: crypto.randomUUID(),
      title: b.title,
      owner: b.owner,
      due: b.due,
      status: "Başlamadı",
      description: String(b.description || "")
        .trim()
        .slice(0, 1000),
    });
    log(p, "Aksiyon eklendi: " + b.title);
    emit({
      type: "action",
      proposalId: p.id,
      actionId: p.actions[p.actions.length - 1].id,
    });
    // Unutulan iş kazanç girişindeyken eklenirse öneri uygulamaya döner.
    if (p.status === STAGES[4]) setStage(p, STAGES[3]);
    else advance(p);
    return;
  }
  if (b.action === "editWork") {
    assert(
      b.kind !== "support",
      "Destek için yalnızca birim seçimi kullanılır.",
    );
    const a = (b.kind === "support" ? p.support : p.actions).find(
      (a) => a.id === b.itemId,
    );
    assert(a && (responsible || manager), "İş düzenleme yetkiniz yok.");
    reason();
    assert(
      validUser(b.owner) && b.due && b.title?.trim(),
      "İş, sorumlu ve tarih zorunlu.",
    );
    isKontrol(b);
    log(
      p,
      "İş güncellendi: " +
        a.title +
        " · Sorumlu: " +
        a.owner +
        " → " +
        b.owner +
        " · Tarih: " +
        a.due +
        " → " +
        b.due +
        " · " +
        b.reason,
    );
    const ownerChanged = a.owner !== b.owner;
    Object.assign(a, { title: b.title, owner: b.owner, due: b.due });
    if (ownerChanged && b.kind !== "support")
      emit({ type: "action", proposalId: p.id, actionId: a.id });
    if (typeof b.description === "string")
      a.description = b.description.trim().slice(0, 1000);
    if (b.kind === "support") a.blocking = !!b.blocking;
    return;
  }
  if (b.action === "actionUpdate") {
    const a = p.actions.find((a) => a.id === b.itemId);
    assert(a && (actionLead || a.owner === u.id), "Aksiyon yetkiniz yok.");
    // Aksiyonun ara durumu yok: açıktır ya da kapanmıştır. "Başlamadı" = açık (yanlış kapatılan yeniden açılır).
    assert(
      ["Başlamadı", "Tamamlandı", "Yapılamadı"].includes(b.status),
      "Geçersiz durum.",
    );
    assert(
      [STAGES[2], STAGES[3], STAGES[4]].includes(p.status),
      "Bu aşamada aksiyon değiştirilemez.",
    );
    if (b.status === "Başlamadı") {
      // Yeniden açmak işi geri çeviren bir karardır: "Yapılamadı" gibi nedeni yazılır (kör test, saha 18.12.2026).
      reason();
      const why = String(b.reason).trim().slice(0, 1000);
      a.status = b.status;
      a.evidence = undefined;
      a.doneAt = undefined;
      log(p, "Aksiyon yeniden açıldı: " + a.title + " · Neden: " + why);
      if (p.status === STAGES[4]) setStage(p, STAGES[3]);
      else advance(p);
      return { status: p.status, owner: p.owner };
    }
    if (b.status === "Yapılamadı") {
      // Aksiyon kapanışı zorunlu seçimdir: yapıldı ya da yapılamadı; yapılamadıysa nedeni yazılır.
      reason();
      a.status = b.status;
      a.evidence = String(b.reason).trim().slice(0, 1000);
      a.doneAt = now;
      log(p, "Aksiyon: " + a.title + " · Yapılamadı · Neden: " + a.evidence);
      advance(p);
      return { status: p.status, owner: p.owner };
    }
    const kanit = typeof b.evidence === "string" ? b.evidence.trim() : "";
    assert(!kanit || gorunen(kanit).length >= MIN_METIN, "Sonuç notu en az 5 karakter olmalı ya da boş bırakılmalı.");
    a.status = b.status;
    if (
      b.status === "Tamamlandı" &&
      typeof b.evidence === "string" &&
      b.evidence.trim()
    ) {
      a.evidence = b.evidence.trim().slice(0, 1000);
      a.doneAt = now;
    }
    log(
      p,
      "Aksiyon: " +
        a.title +
        " · " +
        b.status +
        (a.evidence && b.status === "Tamamlandı"
          ? " · Sonuç: " + a.evidence
          : ""),
    );
    advance(p);
    return { status: p.status, owner: p.owner };
  }
  if (b.action === "finish") {
    // "notImplemented": uygulanamadı olarak kapatır. "implemented": normalde gerekmez, aşama kendiliğinden ilerler;
    // aksiyonları kapalıyken bu aşamaya geri alınan (ya da eski sürümden kalan) öneri için durur.
    // Uygulanamayan öneri kazanç adımına gitmez; nedeniyle "Uygulanamadı" durumunda kapanır.
    assert(
      ["implemented", "notImplemented"].includes(b.outcome),
      "Öneri uygulandı mı, uygulanamadı mı? Birini seçin.",
    );
    if (b.outcome === "notImplemented") {
      assert(
        responsible && [STAGES[2], STAGES[3]].includes(p.status),
        "Yetkiniz yok.",
      );
      assert(
        activeNames(s, "notImplementedReasons").includes(b.reasonCode),
        "Uygulanamama nedenini seçin.",
      );
      reason();
      for (const a of p.actions)
        if (!["Tamamlandı", "Yapılamadı"].includes(a.status))
          a.status = "İptal edildi";
      for (const a of p.support)
        if (!["Tamamlandı", "İptal edildi"].includes(a.status))
          a.status = "İptal edildi";
      if (p.gain) p.gain.valid = false;
      p.notImplemented = {
        reason: b.reasonCode,
        note: String(b.reason).trim().slice(0, 1000),
        at: now,
        by: u.id,
      };
      const old = p.status;
      setStage(p, NOT_IMPLEMENTED);
      log(
        p,
        old +
          " uygulanamama gerekçesi: " +
          b.reasonCode +
          " · " +
          p.notImplemented.note,
      );
      emit({
        type: "notImplemented",
        proposalId: p.id,
        text: b.reasonCode + ". " + p.notImplemented.note,
      });
      return;
    }
    assert(
      responsible && [STAGES[2], STAGES[3]].includes(p.status),
      "Yetkiniz yok.",
    );
    assert(
      p.actions.length &&
        p.actions.every((a) =>
          ["Tamamlandı", "Yapılamadı"].includes(a.status),
        ) &&
        p.actions.some((a) => a.status === "Tamamlandı"),
      "Tüm aksiyonlar sonuçlanmalı (yapıldı ya da yapılamadı) ve en az biri yapılmış olmalı.",
    );
    assert(
      !p.support.some(
        (a) => a.blocking && !["Tamamlandı", "İptal edildi"].includes(a.status),
      ),
      "İlerlemeyi engelleyen destek işleri tamamlanmalı.",
    );
    setStage(p, STAGES[4]);
    return;
  }
  if (b.action === "support" || b.action === "supportFlag") {
    assert(responsible, "Destek birimi seçme yetkiniz yok.");
    assert(s.units.includes(b.unit), "Geçerli bir destek birimi seçin.");
    if (b.action === "supportFlag")
      assert(typeof b.selected === "boolean", "Seçim bilgisi geçersiz.");
    const selected = b.action === "support" ? true : b.selected;
    const open = p.support.filter(
      (a) =>
        a.unit === b.unit && !["Tamamlandı", "İptal edildi"].includes(a.status),
    );
    if (selected) {
      if (open.length) {
        const changed = open.some((a) => !a.blocking);
        for (const a of open) a.blocking = true;
        if (changed) log(p, b.unit + " bekleniyor olarak işaretlendi.");
      } else {
        p.support.push({
          id: crypto.randomUUID(),
          unit: b.unit,
          status: "Bekliyor",
          blocking: true,
          since: now,
        });
        log(p, b.unit + " bekleniyor olarak işaretlendi.");
      }
    } else if (open.length) {
      for (const a of open) a.status = "Tamamlandı";
      log(p, b.unit + " bekleme işareti kaldırıldı.");
      advance(p);
    }
    return;
  }
  if (b.action === "addAttachment") {
    // Uygulama başladıktan sonra "sonra" fotoğrafı: öneren, birlikte önerenler, sorumlu ve aksiyon sorumluları ekleyebilir.
    const involved =
      p.author === u.id ||
      (p.coAuthors || []).includes(u.id) ||
      responsible ||
      p.actions.some((a: any) => a.owner === u.id);
    assert(involved, "Bu öneriye dosya ekleme yetkiniz yok.");
    assert(
      STAGES.indexOf(p.status) >= 3 ||
        p.status === "Kazanç düzeltmesi bekliyor",
      "Sonra fotoğrafı uygulama başladıktan sonra eklenir.",
    );
    const a = b.attachment || {};
    assert(
      a.name &&
        /^data:(image\/(png|jpeg|webp)|application\/pdf);base64,/.test(
          a.data,
        ) &&
        a.data.length < 700000,
      "500 KB altında PNG/JPG/WebP/PDF ekleyin.",
    );
    assert(p.attachments.length < 6, "Bir öneride en fazla 6 ek olabilir.");
    assert(
      filesTotal(p.attachments) + a.data.length <= MAX_FILES_TOTAL,
      "Dosyalar toplamda çok büyük. Daha küçük bir PDF seç ya da daha az dosya ekle.",
    );
    p.attachments.push({
      name: String(a.name).slice(0, 120),
      data: a.data,
      kind: "after",
      at: now,
      by: u.id,
    });
    log(p, "Sonra görseli eklendi: " + String(a.name).slice(0, 120));
    return;
  }
  if (b.action === "supportTicket") {
    // Destek biriminin kendi sistemindeki talep/iş emri numarası (ör. IT: INC-10293, Teknik: İE-2026-77).
    // Değerlendirici takibi oradan yapar; numara boş bırakılırsa silinir.
    assert(responsible, "Talep numarasını yalnızca öneri sorumlusu girebilir.");
    const a = p.support.find((a) => a.id === b.itemId);
    assert(
      a && !["Tamamlandı", "İptal edildi"].includes(a.status),
      "Açık bir destek beklemesi seçin.",
    );
    const ticket = String(b.ticket || "")
      .trim()
      .slice(0, 40);
    assert(
      !ticket || /^[\p{L}\p{N}][\p{L}\p{N} ._\/#-]*$/u.test(ticket),
      "Talep numarasında harf, rakam ve - _ / # . kullanılabilir.",
    );
    if ((a.ticket || "") === ticket) return;
    a.ticket = ticket || undefined;
    log(p, a.unit + " talep no " + (ticket ? ": " + ticket : "silindi."));
    return;
  }
  if (b.action === "supportUpdate") {
    const a = p.support.find((a) => a.id === b.itemId);
    assert(a && (responsible || a.owner === u.id), "Destek işi yetkiniz yok.");
    assert(
      ["Bekliyor", "Devam ediyor", "Tamamlandı", "İptal edildi"].includes(
        b.status,
      ),
      "Geçersiz durum.",
    );
    a.status = b.status;
    log(p, a.unit + " · " + a.title + " · " + b.status);
    advance(p);
    return;
  }
  // Kazanç alanları: hesap yalnız "Parasal" türde istenir; ötekinde kısa açıklama yeter (29 Aralık 2026 kararı).
  const kazancOku = (g: any) => {
    assert(activeNames(s, "gainTypes").includes(g.type) || g.type === p.gain?.type, "Kazanç türü seçin.");
    const explanation = String(g.explanation || "").trim().slice(0, 4000);
    assert(gorunen(explanation).length >= MIN_METIN, "Kazanç açıklamasını en az 5 karakterle yazın.");
    if (!parasal(g)) return { amount: 0, cost: 0, period: "Tek seferlik", type: String(g.type), explanation };
    const amount = Number(g.amount);
    // Kalemler verilmişse maliyet onların toplamıdır; eski istemci ve MCP tek tutar gönderebilir.
    const kalemler = g.costItems && typeof g.costItems === "object" ? g.costItems : null;
    const costItems = kalemler
      ? Object.fromEntries(MALIYET_KALEMLERI.map(([k]) => [k, Number(kalemler[k] || 0)]).filter(([, v]) => v !== 0))
      : undefined;
    const cost = costItems
      ? Math.round(Object.values(costItems).reduce((t: number, v) => t + Number(v), 0) * 100) / 100
      : Number(g.cost);
    assert(
      Number.isFinite(amount) &&
        Number.isFinite(cost) &&
        amount > 0 &&
        cost >= 0 &&
        Object.values(costItems || {}).every((v) => Number.isFinite(v) && Number(v) > 0),
      "Geçerli kazanç ve maliyet girin. Parasal kazanç yoksa başka bir tür seçin.",
    );
    assert(["Tek seferlik", "Aylık", "Yıllık"].includes(g.period), "Hesaplama dönemi seçin.");
    return { amount, cost, ...(costItems ? { costItems } : {}), period: String(g.period), type: String(g.type), explanation };
  };
  const kazancFarki = (a: any, b: any) =>
    ["amount", "cost", "period", "type", "explanation"].some((k) => (a[k] ?? "") !== (b[k] ?? ""));
  // Onaydaki müdür kazancı kendisi değiştirebilir (29 Aralık 2026 kararı): gerekçe yazar, eski tutar geçmişte kalır, kazancı
  // girene ve değerlendirene haber gider. Kazancı giren kişi (by) değişmez; dört göz kuralı onun için sürer.
  if (b.action === "gainEdit") {
    assert(
      responsible && p.status === STAGES[5] && p.gain && !p.gain.evaluatorPending,
      "Kazancı yalnız son onaydaki müdür değiştirebilir.",
    );
    notOwnProposal();
    gainSecondEye(p, u.id);
    reason();
    const eski = p.gain!,
      yeni = kazancOku(b);
    assert(kazancFarki(eski, yeni), "Kazançta değişiklik yok.");
    const yaz = (g: any) => (parasal(g) ? g.amount + " (" + g.period + "), maliyet " + g.cost : g.type);
    const { amount: _a, cost: _c, costItems: _k, period: _p, type: _t, explanation: _e, before: _b, after: _s, previous, ...kalan } = eski as any;
    void [_a, _c, _k, _p, _t, _e, _b, _s];
    p.gain = {
      ...kalan,
      ...yeni,
      editedBy: { by: u.id, at: now, reason: String(b.reason).trim().slice(0, 500) },
      previous: [...(previous || []), { ...eski, previous: undefined }],
    };
    log(p, "Kazanç müdür tarafından değiştirildi: " + yaz(eski) + " → " + yaz(yeni) + " · Gerekçe: " + b.reason);
    emit({ type: "gainEdited", proposalId: p.id, to: eski.by, text: String(b.reason).slice(0, 500) });
    return;
  }
  if (b.action === "gain") {
    assert(
      responsible &&
        [STAGES[4], "Kazanç düzeltmesi bekliyor"].includes(p.status),
      "Kazanç giriş yetkiniz yok.",
    );
    const yeni = kazancOku(b);
    assert(
      p.status !== "Kazanç düzeltmesi bekliyor" || !p.gain || kazancFarki(p.gain, yeni),
      "Kazançta değişiklik yok. İstenen düzeltmeyi yapın.",
    );
    p.gain = {
      ...yeni,
      approved: false,
      valid: true,
      // Kontrol işi (lib/gain-check.ts) bu kişiye düşer. Kendi önerisinin kazancını giren yazılmaz: kontrol değerlendirene gider.
      // Burada karar verilir, çünkü anonim önerinin sahibi istemciye gitmez ve ekran bunu sonradan bilemez.
      by: isMine(p, u.id) ? undefined : u.id,
      previous: p.gain
        ? [...(p.gain.previous || []), { ...p.gain, previous: undefined }]
        : [],
    };
    // Kazancı değerlendiren girmediyse önce o, sonra müdürü onaylar. Girdiyse girişi onayı sayılır.
    if (
      p.evaluator &&
      p.evaluator !== u.id &&
      validUser(p.evaluator) &&
      !isMine(p, p.evaluator)
    )
      p.gain.evaluatorPending = true;
    setStage(p, STAGES[5]);
    return;
  }
  if (b.action === "gainReturn") {
    assert(responsible && p.status === STAGES[5], "Yetkiniz yok.");
    reason();
    p.stageLog = [
      ...(p.stageLog || []),
      { stage: p.status, from: p.stageAt, to: now },
    ];
    p.status = "Kazanç düzeltmesi bekliyor";
    p.owner = ownerFor(p, STAGES[4]);
    p.stageAt = now;
    if (p.gain) p.gain.approved = false;
    log(p, "Kazanç düzeltmeye gönderildi: " + b.reason);
    emit({ type: "stage", proposalId: p.id, from: STAGES[5], to: p.status });
    return;
  }
  if (b.action === "gainApprove") {
    assert(responsible && p.status === STAGES[5] && p.gain, "Yetkiniz yok.");
    notOwnProposal();
    gainSecondEye(p, u.id);
    const note = typeof b.note === "string" ? b.note.trim().slice(0, 500) : "";
    if (p.gain.evaluatorPending) {
      delete p.gain.evaluatorPending;
      p.gain.evaluatorApproval = { by: u.id, at: now, ...(note ? { note } : {}) };
      const next = ownerFor(p, STAGES[5]);
      log(p, "Kazanç değerlendirici onayı verildi" + (note ? ": " + note : "."));
      // Değerlendirici ayrıldıysa iş zaten müdürüne geçmiştir; aynı kişiden ikinci onay istenmez.
      if (next !== u.id) {
        p.stageLog = [
          ...(p.stageLog || []),
          { stage: p.status, from: p.stageAt, to: now },
        ];
        p.owner = next;
        p.stageAt = now;
        emit({ type: "gainSecond", proposalId: p.id });
        return;
      }
      if (p.evaluator === u.id) log(p, "İkinci onayı verecek başka yetkili yok; kazanç tek kişinin onayıyla geçti.");
    }
    p.gain.approved = true;
    p.gain.valid = true;
    p.gain.approver = u.id;
    p.gain.approvedAt = now;
    // Denetim izi: onaylanan kazanç, onay anındaki para birimi ve (varsa) onay notuyla saklanır. Tanımlar sonradan
    // değişse de (ör. para birimi) eski kararın dayanağı kayıttan yeniden kurulabilir.
    p.gain.currency = s.settings?.currency || "₺";
    if (note) p.gain.approvalNote = note;
    log(p, "Kazanç onaylandı" + (note ? ": " + note : "."));
    setStage(p, STAGES[6]);
    return;
  }
  if (b.action === "score") {
    assert(
      responsible && p.status === STAGES[6] && p.gain?.approved,
      "Puanlama için onaylı kazanç gerekli.",
    );
    notOwnProposal();
    const scoring = scoringOf(s);
    assert(
      Array.isArray(b.values) &&
        b.values.length === scoring.criteria.length &&
        b.values.every(
          (x: any, i: number) =>
            Number.isInteger(x) &&
            x >= 1 &&
            x <= scoring.criteria[i].levels.length,
        ),
      "Her ölçüt için bir basamak seçin.",
    );
    // Puan, verildiği andaki tabloyla (basamak adı ve puanı, tavan, sınıf) saklanır: tablo sonradan değişse de
    // eski puan ve sınıfı değişmez. table: 2 → güncel puan tablosu; bu alanı taşımayan eski puanlar "eski tablo".
    const total = scoreTotal(b.values, scoring);
    p.score = {
      previous: p.score
        ? [...(p.score.previous || []), { ...p.score, previous: undefined }]
        : [],
      table: 2,
      values: b.values,
      total,
      grade: gradeOf(total, scoring.grades),
      criteria: scoring.criteria.map((c, i) => ({
        name: c.name,
        max: c.max,
        value: b.values[i],
        label: c.levels[b.values[i] - 1].label,
        points: c.levels[b.values[i] - 1].points,
      })),
      valid: true,
      actor: u.id,
      at: now,
    };
    log(
      p,
      "Puanlama: " +
        p.score.total +
        "/100 · Sınıf " +
        p.score.grade +
        " · " +
        p.score.criteria
          .map((c: any) => c.name + " " + c.points + "/" + c.max)
          .join(", "),
    );
    setStage(p, STAGES[7]);
    // Ödül: kurallar açıksa otomatik kayıt oluşur ve İK'ya düşer (tutar bilgisi geçmişe yazılmaz).
    const reward = buildReward(
      p,
      s.settings?.rewards || DEFAULT_REWARD_SETTINGS,
      now,
      scoring.grades,
    );
    if (reward) {
      s.rewards = [...(s.rewards || []), reward];
      // Ödül türü/değeri geçmişe yazılmaz: öneriyi gören herkes geçmişi görür; ayrıntı yalnız İK ve kişiye görünür.
      log(p, "Ödül değerlendirmesi ödül sorumlusuna iletildi.");
      emit({ type: "reward", proposalId: p.id, text: "created" });
    }
    return;
  }
  throw new Error("İşlem tanınmadı.");
}
