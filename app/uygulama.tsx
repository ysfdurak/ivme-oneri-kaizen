"use client";
import { apiIstek, hesabiTasi, type Oturum, simdikiOturum } from "../lib/istek";
import { kaydedilmemisKaldi, taslaklariBirak } from "./otomatik-kayit";
import type { IlkGiris } from "../lib/giris-bilgisi";
import { mergeDelta } from "../lib/delta";
import { Field } from "./field";
import ReportsPage from "./reports-page";
import { getLocale, intlLocale, t as cevir, translate, gunYaz, anYaz, saatNotu, demoSozlugunuAc } from "../lib/i18n";
import { saatDilimi } from "../lib/saat-dilimi.mjs";
import React, { useEffect, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Plus,
  LayoutDashboard,
  Lightbulb,
  ListChecks,
  GitBranch,
  Users,
  ChartNoAxesCombined,
  Search,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
  Check,
  CheckCheck,
  X,
  Clock,
  LogOut,
  Menu,
  ArrowLeft,
  Send,
  ShieldCheck,
  Monitor,
  Smartphone,
  Paperclip,
  Download,
  RotateCcw,
  UserRound,
  Building2,
  Activity,
  AlertCircle,
  CheckCircle2,
  Ban,
  Pencil,
  Settings2,
  FileText,
  TrendingUp,
  LoaderCircle,
  MessageSquare,
  Bell,
  Upload,
  Award,
  Megaphone,
  Gift,
  Trash2,
} from "lucide-react";
import {
  actionClosed,
  implementationState,
  STAGES,
  CLOSED,
  ROLES,
  MANAGER_ROLES,
  STAGE_TARGET_DAYS,
  overdueDays,
  lateLabel,
  Proposal,
  State,
  User,
  money,
  currency,
  date,
  waiting,
  supportWaits,
  NOT_IMPLEMENTED,
  SAFETY,
  leaveOf,
  gainFigures,
  approvedGainTotals,
  CATEGORY_LIST,
  activeCampaigns,
  ANON,
  supportWaitText,
  dayUnit,
  stageDays,
  setCurrency,
  canEvaluate,
  MAX_FORWARDS,
  MAX_REVISION_FILES,
  ownerCanChange,
  canEnterFor,
  raporGorur,
  trGunuIso,
  MIN_METIN,
  MALIYET_KALEMLERI,
  parasal,
  todayTR,
  workloadOf,
} from "../lib/model";
import { nextStep } from "../lib/next-step";
import { GAIN_CHECK_RESULTS, gainCheckDate, gainCheckDue } from "@/lib/gain-check";
import DashboardPage from "./dashboard-page";
import LanguageSwitch from "./language-switch";
import PersonPicker from "./person-picker";
import DefinitionsPage from "./definitions-page";
import { IlkKurulumHatirlatma } from "./ilk-kurulum";
import SimilarPanel, { DuplicateGate } from "./similar-panel";
import UserImport from "./user-import";
import RecognitionPage from "./recognition-page";
import BeforeAfter from "./before-after";
import McpAccess from "./mcp-access";
import {
  activeNames,
  activeSubs,
  applyTargetDays,
  listOf,
  gradeOf,
  isLegacyScore,
  scoreGrade,
  scoreTotal,
  scoringOf,
} from "../lib/definitions";
import RewardsPage from "./rewards-page";
import { DemoGuide } from "./demo-guide";
import { useBackButton } from "./use-back-button";
import { aramaKatla } from "../lib/baslik";
import { kararIzi, kazancTaslagi, pencereBirlestir, pencereKaydi } from "../lib/pencere";
import { taslakDevral, taslakEksik, taslakKendi, taslakYaz } from "../lib/taslak";
import { arsivEkle, arsivSorgusu, arsivde, listeSuz, odulEkle } from "../lib/liste";
import { ArsivNotu, useArsiv, type ArsivIstek } from "./use-arsiv";
import TutarKutusu from "./tutar-kutusu";
import { excelIndir } from "./excel-indir";
import { geriBildirimBaslat, olc, olcumBaslat, type OlcumAyari } from "./olcum";
import { pickRule, rewardText } from "../lib/rewards";
import { REPORTS } from "../lib/dashboard";
import { gonderimKimligi, type GonderimKimligi } from "../lib/gonderim";
import { BAGLANTI_HATASI, hataMetni } from "../lib/hata-metni";
import { sayiAlaniKoru } from "../lib/ortak-arayuz.mjs";
const NAV = [
  ["overview", "Çalışma merkezim", LayoutDashboard],
  ["list", "Öneriler", Lightbulb],
  ["tasks", "İşlerim", ListChecks],
  ["dashboard", "Durum panosu", Activity],
  ["recognition", "Tanınma", Award],
  ["rewards", "Ödüller", Gift],
  ["reports", "Raporlar", ChartNoAxesCombined],
  ["matrix", "Atama matrisi", GitBranch],
  ["users", "Kullanıcılar", Users],
  ["definitions", "Tanımlar", Settings2],
] as const;
/** Akışta tek adımı yapan roller yalnız kendi işini görür: bekleyen işler ve kendi geçmişi (saha kuralı, 18.12.2026).
 * Pano, kazanç toplamı, raporlar ve dışa aktarım yönetimin işidir. */
/** Betik gelmeden basılan rol düğmesi: basış kaybolmasın diye saklanır (canlı test, 30 Aralık 2026). Sayfa hazır olunca durur. */
const ERKEN_ROL =
  "document.addEventListener('click',function(e){var b=!window.ivmeHazir&&e.target.closest&&e.target.closest('[data-rol]');" +
  "if(b){window.ivmeErkenRol=b.dataset.rol;document.documentElement.dataset.rolBekliyor='1'}},true)";
const TASK_ROLES = ["pre", "gain", "score", "support", "reward"];
const TASK_NAV = ["tasks", "rewards", "list", "recognition"];
const maliyetToplami = (k?: Record<string, string | number>) =>
  Math.round(Object.values(k || {}).reduce<number>((t, v) => t + (Number(v) || 0), 0) * 100) / 100;
/** Kazanç penceresinde yazılan tutarların ilk yıl neti. */
const taslakNet = (d: any) =>
  gainFigures({ amount: Number(d.amount), cost: maliyetToplami(d.costItems), period: d.period }).net;
/** Kazanç penceresinin başlangıcı. Kalemsiz eski maliyet kaybolmasın diye Malzeme'ye yazılır; kişi dağıtır. */
/** Çakışma iletisindeki alan adları. */
const PENCERE_ALANI: Record<string, string> = {
  title: "Başlık",
  problem: "Mevcut durum",
  solution: "Çözüm önerisi",
  operation: "Bölüm",
  category: "İyileştirme alanı",
  proposalType: "Öneri tipi",
  operations: "Bölümler",
  note: "Not",
  amount: "Tutar",
  period: "Dönem",
  type: "Kazanç türü",
  explanation: "Açıklama",
  costItems: "Maliyet",
  owner: "Sorumlu",
  due: "Hedef tarih",
  description: "Açıklama",
  directorate: "Müdürlük",
  pre: "Ön değerlendirme",
  operationOwner: "Bölüm sorumlusu",
  gain: "Kazanç girişi",
  score: "Puanlama",
  from: "Başlangıç",
  to: "Bitiş",
  disabledReports: "Pano rapor ayarları",
  orgName: "Kurum adı",
};
const MATRIS_BASLIK: Record<string, string> = {
  pre: "Ön değerlendirme",
  operationOwner: "Bölüm sorumlusu",
  gain: "Kazanç girişi",
  score: "Puanlama",
};
const eksikGorev = (r: any) => Object.keys(MATRIS_BASLIK).some((k) => !r[k]);
const initialForm = {
  title: "",
  problem: "",
  solution: "",
  operation: "",
  category: "",
  attachments: [] as any[],
  location: "",
  expectedBenefit: "",
  coAuthors: [] as string[],
  anonymous: false,
  campaign: "",
  subcategory: "",
  onBehalfOf: "",
  urgent: false,
  alreadyImplemented: false,
  gonderim: null as GonderimKimligi | null,
};
const CATEGORIES = CATEGORY_LIST;
// Sunucu tarafındaki sınır: base64 olarak 700.000 karakter ≈ 500 KB dosya.
const MAX_ATTACHMENT = 500_000;
// Fotoğraf ~220 KB'a küçültülür: revizyon ve "sonra" fotoğraflarıyla birlikte 6 ek tek satıra sığsın (lib/model.ts › MAX_FILES_TOTAL).
const MAX_PHOTO_URL = 290_000;
function readAsDataUrl(f: Blob) {
  return new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = rej;
    r.readAsDataURL(f);
  });
}
/** Fotoğrafı uzun kenarı en fazla 1600 px olacak şekilde küçültür, JPEG'e çevirir ve
 * 500 KB altına inene kadar kaliteyi/boyutu kademeli düşürür. */
async function shrinkImage(f: File) {
  const bitmap = await createImageBitmap(f, {
    imageOrientation: "from-image",
  } as any);
  let longest = 1600;
  try {
    for (let attempt = 0; attempt < 8; attempt++) {
      const scale = Math.min(
        1,
        longest / Math.max(bitmap.width, bitmap.height),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff"; // Saydam PNG'ler siyah görünmesin.
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.82, 0.7, 0.58]) {
        const data = canvas.toDataURL("image/jpeg", quality);
        if (data.length <= MAX_PHOTO_URL) return data;
      }
      longest = Math.round(longest * 0.75);
    }
  } finally {
    bitmap.close();
  }
  throw new Error("Fotoğraf küçültülemedi.");
}
/** Destek beklemesi satırı: birim, kaç gündür beklendiği ve dış sistemdeki talep numarası. */
function TicketRow({
  wait,
  disabled,
  onSave,
}: {
  wait: { id: string; unit: string; ticket: string; days?: number };
  disabled: boolean;
  onSave: (ticket: string) => void;
}) {
  const [value, setValue] = useState(wait.ticket);
  useEffect(() => setValue(wait.ticket), [wait.ticket]);
  const id = "ticket-" + wait.id;
  return (
    <form
      className="ticket-row"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim() !== wait.ticket) onSave(value.trim());
      }}
    >
      <label htmlFor={id}>
        <b>{wait.unit}</b>
        <small>
          {wait.days !== undefined
            ? wait.days + " gündür bekleniyor"
            : "Bekleniyor"}
        </small>
      </label>
      <input
        id={id}
        placeholder="Talep no (ör. INC-10293)"
        maxLength={40}
        value={value}
        disabled={disabled}
        onChange={(e) => setValue(e.target.value)}
      />
      <button
        className="secondary"
        disabled={disabled || value.trim() === wait.ticket}
      >
        Kaydet
      </button>
    </form>
  );
}
/** Detaydan eklenen tek dosyayı hazırlar: fotoğraf küçültülür, PDF 500 KB sınırına bakılır. */
/** Öneri formu ve "sonra" fotoğrafı aynı türleri kabul eder; fotoğraf tarayıcıda JPG'ye çevrilir. */
const fotografMi = (f: File) =>
  /^image\/(png|jpeg|webp|heic|heif)$/.test(f.type) || /\.(heic|heif)$/i.test(f.name);
async function prepareFile(f: File) {
  const isImage = fotografMi(f);
  if (!isImage && f.type !== "application/pdf")
    throw Error("Yalnızca fotoğraf veya PDF eklenebilir.");
  if (!isImage && f.size > MAX_ATTACHMENT)
    throw Error("PDF dosyası en fazla 500 KB olabilir.");
  if (isImage && f.size > 25_000_000)
    throw Error("Fotoğraf çok büyük (25 MB üstü).");
  return isImage ? shrinkImage(f) : readAsDataUrl(f);
}
/** Öneri sahibine tek satırda: son işlem, sıradaki sorumlu, bu aşamada bekleme süresi.
 * Düzeltme istenen, reddedilen ya da uygulanamayan öneride gerekçe de aynı yerde okunur. */
function trackOf(p: Proposal) {
  const hist = [...(p.history || [])].sort((a, b) => b.at.localeCompare(a.at));
  const last = hist[0];
  const after = (key: string) => {
    const h = hist.find((x) => x.text.includes(key));
    return h ? h.text.slice(h.text.indexOf(key) + key.length).trim() : "";
  };
  const closed = CLOSED.includes(p.status);
  const days = Math.max(0, Math.floor((Date.now() - new Date(p.stageAt || p.created).getTime()) / 86400000));
  let reason: { label: string; text: string; act: string } | null = null;
  if (p.status === "Revizyon bekliyor") reason = { label: "Düzenleme gerekçesi:", text: after("Revizyon istendi:"), act: "Düzenleme istendi" };
  else if (p.status === "Kazanç düzeltmesi bekliyor") reason = { label: "Düzeltme gerekçesi:", text: after("Kazanç düzeltmeye gönderildi:"), act: "Kazanç düzeltmeye gönderildi" };
  else if (p.status === "Reddedildi") reason = { label: "Ret gerekçesi:", text: after("ret gerekçesi:") || p.rejectReason || "", act: "Reddedildi" };
  else if (p.status === NOT_IMPLEMENTED && p.notImplemented)
    reason = { label: "Uygulanamama nedeni:", text: [p.notImplemented.reason, p.notImplemented.note].filter(Boolean).join(" · "), act: "Uygulanamadı olarak kapatıldı" };
  if (reason && !reason.text) reason = null;
  return { last, closed, days, reason };
}
/** Listede ret, düzeltme ya da uygulanamama gerekçesinin kısa hâli (tamamı başlıkta). */
function ReasonLine({ p }: { p: Proposal }) {
  const r = trackOf(p).reason;
  if (!r) return null;
  return (
    <small className="list-reason" title={r.text}>
      <b>{r.label}</b> {r.text.length > 70 ? r.text.slice(0, 70) + "…" : r.text}
    </small>
  );
}
/** Önerinin süreçte kaçıncı adımda olduğunu ve çalışana gösterilecek açıklamayı verir. */
function progressOf(p: Proposal) {
  const i = STAGES.indexOf(p.status);
  if (p.status === "Revizyon bekliyor")
    return {
      step: 1,
      tone: "warn",
      label: "Değerlendirici düzenleme istedi · sıra sende",
    };
  if (p.status === "Kazanç düzeltmesi bekliyor")
    return { step: 5, tone: "", label: "Kazanç bilgisi düzeltiliyor" };
  if (p.status === "Reddedildi")
    return {
      step: STAGES.length,
      tone: "red",
      label: "Sonuçlandı · reddedildi",
    };
  if (p.status === "İptal edildi")
    return {
      step: STAGES.length,
      tone: "red",
      label: "Sonuçlandı · iptal edildi",
    };
  if (p.status === NOT_IMPLEMENTED)
    return {
      step: STAGES.length,
      tone: "warn",
      label: "Sonuçlandı · uygulanamadı",
    };
  if (p.status === SAFETY)
    return {
      step: STAGES.length,
      tone: "warn",
      label: p.safety?.done ? "İSG ilgilendi" : "İSG'de · acil risk",
    };
  if (p.status === "Tamamlandı")
    return { step: STAGES.length, tone: "green", label: "Hayata geçti" };
  return {
    step: i + 1,
    tone: "",
    label: "Adım " + (i + 1) + "/" + (STAGES.length - 1),
  };
}
/** "X gündür bu aşamada" metni; hedef süre aşıldıysa gecikmeyi vurgular. */
function StageAge({
  p,
  suffix = "gündür bu aşamada",
}: {
  p: Proposal;
  suffix?: string;
}) {
  if (CLOSED.includes(p.status)) return <>Süreç kapalı</>;
  const late = overdueDays(p);
  return (
    <span className={late ? "overdue" : ""}>
      {/* Tek metin: ayrı parçalar İngilizcede tekil/çoğul kalıbına uymuyor, "1 days" çıkıyordu. */}
      {stageDays(p.stageAt) + " " + suffix}
      {late > 0 && <b> · {lateLabel(p)}</b>}
    </span>
  );
}
function Badge({ status }: { status: string }) {
  return (
    <span
      className={
        "badge " +
        (status === "Tamamlandı"
          ? "green"
          : status === "Reddedildi" || status === "İptal edildi"
            ? "red"
            : status === SAFETY
              ? "amber"
            : status === NOT_IMPLEMENTED
              ? "slate"
              : status.includes("Kazanç")
                ? "amber"
                : status === "Uygulamada"
                  ? "blue"
                  : "neutral")
      }
    >
      <i />
      {status}
    </span>
  );
}
function Avatar({ name, small = false }: { name: string; small?: boolean }) {
  return (
    <span className={"avatar " + (small ? "small" : "")}>
      {/* Baş harfler arayüz dilindeki addan alınır ("Anonim çalışan" → AÇ, "Anonymous employee" → AE);
          büyük harfe çevrilir ki sözlükteki kısa kelimelerle (ör. "Aç") karışıp çevrilmesin. */}
      {translate(name)
        .split(" ")
        .map((x) => x[0])
        .slice(0, 2)
        .join("")
        .toLocaleUpperCase(intlLocale())}
    </span>
  );
}
/**
 * Uygulamanın tamamı (tarayıcı bileşeni). app/page.tsx sunucuda çağırır: vitrinde oturumsuz ziyaretçi için (her iki dilde)
 * `ilk` gelir ve giriş ekranı HTML'de hazır gelir; yoksa ilk ekran /api/auth yanıtını bekler (lib/giris-bilgisi.ts).
 */
export default function App({ ilk = null }: { ilk?: IlkGiris | null }) {
  const [user, setUser] = useState<User | null>(null),
    [boot, setBoot] = useState(!ilk),
    [demo, setDemo] = useState(!!ilk?.demo),
    [showcase, setShowcase] = useState<
      { username: string; label: string; hint: string }[] | null
    >(ilk?.showcase ?? null),
    [edition, setEdition] = useState(ilk?.edition === "ai" ? "ai" : "surec"),
    [altDemo, setAltDemo] = useState<{ url: string; lang: string; label: string } | null>(ilk?.altDemo ?? null),
    // Vitrinde ortak ölçüm ve geri bildirim (app/olcum.ts); şirket kurulumunda null kalır.
    [olcum, setOlcum] = useState<OlcumAyari | null>(null),
    [olcumHazir, setOlcumHazir] = useState(false),
    // Kurum kurulumunda ortak ölçüm yok; "Geri bildirim ver" ağ isteği göndermeyen şablonla açılır (app/olcum.ts).
    [yerelGeriBildirim, setYerelGeriBildirim] = useState(false),
    [state, setState] = useState<State | null>(null),
    [users, setUsers] = useState<User[]>([]),
    [version, setVersion] = useState(0),
    [page, setPage] = useState("overview"),
    [mobile, setMobile] = useState(false),
    [busy, setBusy] = useState(false),
    [toast, setToast] = useState(""),
    [error, setError] = useState("");
  // Kurumun para birimi (Tanımlar → Para birimi): tutarlar ve "₺" yazan başlıklar bu simgeyle gösterilir.
  setCurrency(state?.settings?.currency);
  const [formStep, setFormStep] = useState(1),
    [queueScope, setQueueScope] = useState("team");
  const [login, setLogin] = useState({ username: "admin", password: "" }),
    [pw, setPw] = useState({ oldPassword: "", password: "", confirm: "" });
  const [search, setSearch] = useState(""),
    [statusFilter, setStatusFilter] = useState(""),
    [unitFilter, setUnitFilter] = useState(""),
    [opFilter, setOpFilter] = useState(""),
    [deptFilter, setDeptFilter] = useState(""),
    [dirFilter, setDirFilter] = useState(""),
    [authorFilter, setAuthorFilter] = useState(""),
    [ownerFilter, setOwnerFilter] = useState(""),
    [catFilter, setCatFilter] = useState(""),
    [locFilter, setLocFilter] = useState(""),
    [sortBy, setSortBy] = useState<{ key: string; dir: 1 | -1 }>({
      key: "created",
      dir: -1,
    }),
    [pageNo, setPageNo] = useState(1),
    [pageSize, setPageSize] = useState(25),
    [fromFilter, setFromFilter] = useState(""),
    [toFilter, setToFilter] = useState(""),
    [listTab, setListTab] = useState("all"),
    [filters, setFilters] = useState(false),
    [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState<string | null>(null),
    // Öneriden benzerine geçilince "Geri" düğmesi için açılış sırası.
    [detailStack, setDetailStack] = useState<string[]>([]),
    [detailTab, setDetailTab] = useState("summary"),
    [form, setForm] = useState(initialForm),
    [modal, setModal] = useState<any>(null),
    [draft, setDraft] = useState<any>({}),
    [commentText, setCommentText] = useState("");
  // Odaktaki sayı alanında fare tekerleği değeri sessizce değiştirmesin: tekerlek dönünce alan odaktan çıkar,
  // sayfa kayar, değer aynı kalır (hata defteri "Sayfayı kaydırınca sayı alanındaki değer değişti").
  useEffect(() => {
    sayiAlaniKoru();
  }, []);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (modal) {
          setModal(null);
          setError("");
        } else if (detail) setDetail(null);
        else setMobile(false);
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [modal, detail]);
  // Erişilebilirlik: pencere veya detay açılınca klavye odağı içine taşınır.
  useEffect(() => {
    setPageNo(1);
  }, [
    search,
    statusFilter,
    unitFilter,
    opFilter,
    deptFilter,
    dirFilter,
    authorFilter,
    ownerFilter,
    catFilter,
    locFilter,
    fromFilter,
    toFilter,
    listTab,
    pageSize,
  ]);
  useEffect(() => {
    if (!modal && !detail) return;
    const t = setTimeout(() => {
      const root = document.querySelector(modal ? ".modal" : ".drawer");
      // Dokunmatik ekranda yazı alanına odaklanmak klavyeyi açıp düğmeleri kapatıyordu: odak pencerenin kendisine gider.
      const dokunmatik = window.matchMedia("(pointer: coarse)").matches;
      if (modal && dokunmatik) return root?.querySelector<HTMLElement>("#modal-title")?.focus();
      const target = root?.querySelector<HTMLElement>(
        modal
          ? "textarea, input, select, button:not(.icon-button)"
          : ".icon-button",
      );
      target?.focus();
    }, 30);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız pencere türü ya da ayrıntı değişince odak taşınır
  }, [modal?.type, detail]);
  useEffect(() => {
    if (page === "new") window.scrollTo({ top: 0, behavior: "instant" });
  }, [formStep, page]);
  // Pasif kullanıcılar adın yanında işaretlenir; aynı adı taşıyan kişiler departmanla ayırt edilir.
  const kisiler = React.useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  /** Gönderim iletisinin son cümlesi. Sorumlusuz bölümde "Ön değerlendirmeyi — yapacak" yazıyordu (1 Ocak 2027). */
  const onDegerlendiren = (id?: string) =>
    id ? `Ön değerlendirmeyi ${who(id)} yapacak.` : "Bölümün sorumlusu belli olunca ön değerlendirme başlar.";
  const who = (id: string) => {
    if (id === ANON) return "Anonim çalışan";
    const u = kisiler.get(id);
    return u ? u.name + (u.active === 0 ? " (pasif)" : "") : "—";
  };
  const personLabel = (u: User) =>
    u.name +
    (users.filter((x) => x.name === u.name).length > 1
      ? " · " + u.department
      : "") +
    (u.active === 0 ? " (pasif)" : "");
  const sortedUsers = users
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, "tr"));
  /** Devir kaydında adı geçen kişiler ("Devirleri" düğmesi yalnız onlarda çıkar). */
  const devirli = React.useMemo(
    () => new Set((state?.transfers || []).flatMap((t) => [t.from, t.to, ...t.changes.flatMap((c) => [c.prev, c.next])])),
    [state?.transfers],
  );
  const inactiveIds = users.filter((u) => u.active === 0).map((u) => u.id);
  // Kurum kurulumunda ad girilene kadar ürün adı görünür; demoda örnek şirket adı.
  const orgName = state?.settings?.orgName || (demo || showcase ? "Lojistik" : "İvme");
  const org = state?.settings?.org || {
    departments: [],
    directorates: [],
    divisions: [],
    groups: [],
    levels: { division: false, group: false },
  };
  /** Kullanıcının üzerindeki açık iş sayısı: sorumlu olduğu açık öneriler, açık aksiyonları ve matris görevleri. */
  const workload = (id: string) =>
    workloadOf(state?.proposals || [], state?.matrix || [], id);
  /** Yaygınlaştırmayı bölüm sorumlusu yazar (sunucu aynı kuralı uygular: lib/workflow.ts › spread). */
  const yaygGirer = (p: Proposal) =>
    [STAGES[3], STAGES[4], STAGES[5], STAGES[6], "Kazanç düzeltmesi bekliyor"].includes(p.status) &&
    (user?.role === "admin" ||
      [p.evaluator, state?.matrix.find((r) => r.operation === p.operation)?.operationOwner].includes(user?.id));
  const yaygMetni = (p: Proposal) =>
    p.spread ? p.spread.operations.join(", ") || "Başka bölümde uygulanmadı" : "";
  /** Destek birimini sorumlu seçer; revizyondaki öneri önerende olsa da o seçemez (sunucu aynı kuralı uygular). */
  const canPickUnits = (p: Proposal) =>
    user?.role === "admin" ||
    (p.owner === user?.id && p.status !== "Revizyon bekliyor");
  // Yalnız matriste görevi kalan pasif kişi buraya girmez: yeni işler zaten müdürüne yönlenir, bekleyen iş yoktur.
  // (Girince uyarı "0 açık iş pasif kullanıcıların üzerinde bekliyor" diyordu.)
  /** Eski dosya aktarımı kişiyi kendi yöneticisi yapabiliyordu (1 Ocak 2027); kayıt kendiliğinden değişmez, yönetici düzeltir. */
  const kendiYoneticisi = users.filter((u) => u.active !== 0 && !!u.manager && u.manager === u.id);
  const strandedUsers = users
    .filter((u) => u.active === 0)
    .map((u) => ({ u, w: workload(u.id) }))
    .filter(({ w }) => w.proposals + w.actions > 0);
  const [userSearch, setUserSearch] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const preOnly = TASK_ROLES.includes(user?.role || "");
  const isPre = user?.role === "pre";
  const admin = user?.role === "admin",
    manager = MANAGER_ROLES.includes(user?.role || ""),
    canManage = admin || manager;
  // Raporlar ekranı: çalışan ve ekip lideri görmez (kullanıcı kararı 25 ve 29 Aralık 2026, lib/model.ts › raporGorur).
  const raporlar = raporGorur(user);
  // Aktarılanlar süzgecinde yönetici kapalı kayıtları da seçebilir (silmek için).
  const selectableOf = (p: Proposal) =>
    !CLOSED.includes(p.status) || (admin && statusFilter === "__imported");
  /** Vitrinde sunucunun reddettiği pencereler: form doldurulmadan söylenir (kör test, 29 Aralık 2026). */
  const demodaKapali = !!showcase && ["user", "resetPass", "prefs"].includes(modal?.type);
  /** Kullanıcılar ekranının sekmesi ve devir geçmişinin kişi süzgeci. */
  const [kisiSekmesi, setKisiSekmesi] = useState<"kisiler" | "devirler">("kisiler");
  const [devirKisi, setDevirKisi] = useState("");
  const [toastWarn, setToastWarn] = useState(false);
  /** Kaydı süren destek birimi: kutu yanıtı beklemeden işaretlenir. */
  const [birimBekliyor, setBirimBekliyor] = useState<{ id: string; unit: string; selected: boolean } | null>(null);
  const bildirimSuresi = React.useRef<{ id?: ReturnType<typeof setTimeout>; an: number }>({ an: 0 });
  const alert = (m: string, warn = false) => {
    setToast(m);
    setToastWarn(warn);
    // Önceki bildirimin süresi yenisini erken kapatmasın.
    clearTimeout(bildirimSuresi.current.id);
    bildirimSuresi.current = { id: setTimeout(() => setToast(""), 7000), an: Date.now() };
  };
  // Penceredeki hata uzun formun altında kalıp görünmüyordu (26 Kasım 2026 örneklemi): hata çıkınca oraya kaydır.
  React.useEffect(() => {
    if (modal && error)
      document.querySelector(".modal .modal-body > .error")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [modal, error]);
  // Elimizdeki sürüm sunucuya gönderilir; değişiklik yoksa kayıtlar yeniden indirilmez.
  const versionRef = React.useRef(0);
  // Ekrandaki durumun en son hâli: yenileme biter bitmez, çizim beklenmeden okunur (açık pencerenin denetimi).
  const stateRef = React.useRef<State | null>(null);
  const durumYaz = (f: State | null | ((s: State | null) => State | null)) => {
    stateRef.current = typeof f === "function" ? f(stateRef.current) : f;
    setState(stateRef.current);
  };
  const eskidi = React.useRef(false); // son komut 409 aldı
  /** Gördüğümüz sürüm → arada başkası yazmadan kendi işlemimizin ürettiği sürüm. Sırada bekleyen ikinci kaydımız, birincisi yüzünden
   * "başka bir kullanıcı güncelledi" (409) almasın; araya başkası girdiyse eşleme yoktur, sunucu yine durdurur. */
  const kendiSurumum = React.useRef(new Map<number, number>());
  /** Ekranda çizilmiş sürüm; versionRef'ten geride olduğu an, gelen yanıt henüz çizilmemiştir. */
  const cizilenSurum = React.useRef(0);
  React.useLayoutEffect(() => {
    cizilenSurum.current = version;
  }, [version]);
  const [hesapDegisti, setHesapDegisti] = useState(false);
  /** Bu çizimin oturumu: eski çizimden kalan komut ve yenileme, oturumu kapandıysa bir şey göndermez (lib/istek.ts). */
  const [sahip, setSahip] = useState(simdikiOturum);
  /** Giriş ve çıkışın tek yolu: önce eski oturumun bekleyen işleri bırakılır, sonra ekran değişir. */
  function kisiyiAc(u: User | null) {
    setSahip(hesabiTasi(u?.id || "", setHesapDegisti));
    taslaklariBirak();
    setUser(u);
  }
  // Komutu süren oturum. Öncekinin yanıtı beklenen komutu sonra girenin düğmelerini kilitlemez.
  const gonderiliyor = React.useRef<Oturum | null>(null); // düğme ekranda pasifleşmeden gelen ikinci basış da aynı kaydı bir daha açmasın
  // Kullanıcı listesinin parmak izi: sunucu liste değişmediyse listeyi yeniden göndermez.
  const usersVersionRef = React.useRef("");
  // Büyük kurumda indirilmemiş eski kayıtların özeti (lib/veri/arsiv.ts); küçük kurumda yoktur.
  const arsivRef = React.useRef<State["arsiv"]>(undefined);
  const durumSorgusu = (force = false) => {
    const known = force ? 0 : versionRef.current;
    const q = new URLSearchParams();
    if (known) q.set("v", String(known));
    if (!force && usersVersionRef.current) q.set("uv", usersVersionRef.current);
    if (known && arsivRef.current) q.set("s", arsivRef.current.sinir);
    return q.toString();
  };
  async function refresh(force = false) {
    const q = durumSorgusu(force);
    const r = await apiIstek("/api/state" + (q ? "?" + q : ""), {
        cache: "no-store",
      }, sahip),
      b: any = await r.json();
    if (!r.ok) throw Error(b.error);
    durumIsle(b);
  }
  // İlk veri alınamadıysa nedeni ayrı tutulur: ekran değiştirmek genel hatayı siliyor, "Tekrar dene" kaybolup ekran
  // "Veriler yükleniyor…"da kalıyordu (gece yük testi, 30 Aralık 2026).
  const [ilkHata, setIlkHata] = useState("");
  function ilkYukle() {
    setIlkHata("");
    refresh(true).catch((e) => sahip.acik && setIlkHata(hataMetni(e)));
  }
  /** Sunucudan gelen durumu ekrana işler: 30 sn'lik yenileme ve işlem yanıtı (command) aynı yolu kullanır. */
  function durumIsle(b: any) {
    if (b.users) setUsers(b.users);
    if (b.uv) usersVersionRef.current = b.uv;
    if (b.unchanged) return;
    if (b.delta) {
      // Kısmi yenileme: yalnız değişen öneriler geldi (satır bazlı depolama, Aralık 2026). Elimizdeki listeye işlenir;
      // sıra sunucudaki "ord" ile korunur (yeni öneri en üstte). Gelmeyen öneri değişmemiştir.
      durumYaz((s: any) => (s ? { ...mergeDelta(s, b), ...(b.arsiv ? { arsiv: b.arsiv } : {}) } : s));
      // Açık duran öneri kişinin listesinden çıktıysa (ön değerlendirici kararını verdi) ayrıntısı da kapanır; yoksa öneri
      // geri geldiğinde pencere kendiliğinden açılır, arşivli kurumda da görülmeyen kaydın ayrıntısı istenir.
      if (b.removed?.length) setDetail((d) => (d && b.removed.includes(d) ? null : d));
      if (b.arsiv) arsivRef.current = b.arsiv;
      setVersion(b.version);
      versionRef.current = b.version;
      return;
    }
    // Kurumun hedef süreleri gecikme hesaplarına uygulanır (Tanımlar > Hedef süreler).
    applyTargetDays(b.state);
    arsivRef.current = b.state.arsiv;
    durumYaz(b.state);
    setVersion(b.version);
    versionRef.current = b.version;
  }
  useEffect(() => {
    // Giriş ekranı sunucuda hazır çizildiyse (vitrin, oturumsuz) aynı bilgi yeniden istenmez; ölçüm burada başlar.
    if (ilk) return void girisBilgisi(ilk);
    fetch("/api/auth")
      .then((r) => r.json())
      .then(girisBilgisi)
      .catch(() => setError(BAGLANTI_HATASI))
      .finally(() => setBoot(false));
    function girisBilgisi(b: any) {
        if (b.showcase || (!b.error && b.demo)) demoSozlugunuAc(!b.showcase);
        kisiyiAc(b.user);
        setDemo(!b.error && b.demo !== false);
        setShowcase(Array.isArray(b.showcase) ? b.showcase : null);
        setEdition(b.edition === "ai" ? "ai" : "surec");
        setAltDemo(b.altDemo && typeof b.altDemo.url === "string" ? b.altDemo : null);
        if (b.olcum && typeof b.olcum.url === "string") {
          setOlcum(b.olcum);
          olcumBaslat(b.olcum, () => setOlcumHazir(true));
        }
        if (!b.showcase) geriBildirimBaslat(b.geriBildirim, () => setYerelGeriBildirim(true));
        if (!b.demo) setLogin((l) => ({ ...l, username: "" }));
        if (b.error) setError(b.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız açılışta bir kez
  }, []);
  // Ölçüm: hangi ekranda ne kadar kalındı (yalnızca vitrin; olcum yoksa olc() hiçbir şey yapmaz).
  useEffect(() => {
    if (boot) return;
    olc("ekran", !user ? "giris" : detail ? "detay" : page);
  }, [boot, user, page, detail]);
  useEffect(() => {
    versionRef.current = 0;
    kendiSurumum.current.clear();
    if (user && !user.mustChange)
      ilkYukle();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız kullanıcı değişince
  }, [user]);
  useEffect(() => {
    if (!user || user.mustChange) return;
    const fn = () => refresh().catch(() => {});
    const id = setInterval(fn, 30000);
    window.addEventListener("focus", fn);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", fn);
    };
  }, [user]);
  // Bağlantı ile gelme: e-postadaki "/?oneri=KZ-…" ya da QR'daki "/?yeni=1&bolum=…&lokasyon=…".
  // Giriş ekranından geçilse de kaybolmasın diye oturum deposunda tutulur, adres çubuğundan silinir.
  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search);
      if (q.has("oneri") || q.has("yeni")) {
        sessionStorage.setItem(
          "ivme-link",
          JSON.stringify({
            oneri: q.get("oneri") || "",
            yeni: q.has("yeni"),
            bolum: q.get("bolum") || "",
            lokasyon: q.get("lokasyon") || "",
          }),
        );
        history.replaceState(null, "", location.pathname);
      }
    } catch {}
  }, []);
  useEffect(() => {
    if (!state || !user || user.mustChange) return;
    let link: any = null;
    try {
      link = JSON.parse(sessionStorage.getItem("ivme-link") || "null");
      sessionStorage.removeItem("ivme-link");
    } catch {}
    if (!link) return;
    if (link.oneri) {
      const p = state.proposals.find((x) => x.id === link.oneri);
      if (p) openWork(p);
      else if (state.arsiv) selectDetail(link.oneri);
      else alert(link.oneri + " bulunamadı ya da bu öneriyi görme yetkin yok.", true);
    } else if (link.yeni) {
      const operation = state.operations.includes(link.bolum) ? link.bolum : "";
      const loc = (state.settings?.locations || []).includes(link.lokasyon)
        ? link.lokasyon
        : "";
      setForm((f) => ({
        ...f,
        operation: operation || f.operation,
        location: loc || f.location,
      }));
      navigate("new");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bağlantı yalnız veri ya da oturum değişince işlenir
  }, [state, user?.id, user?.mustChange]);
  // Yarım kalan öneri taslağı cihazda kullanıcıya özel saklanır; gönderilince silinir.
  const [draftRestored, setDraftRestored] = useState(false);
  const taslakHazir = React.useRef(""); // taslağı okunmuş kullanıcı
  /** "Temizle ve baştan başla" sonrası geri almak için; yeni bir şey yazılınca düğme kalkar. */
  const [silinenTaslak, setSilinenTaslak] = useState<typeof initialForm | null>(null);
  useEffect(() => {
    if (!user || user.mustChange) return;
    let iptal = false;
    const kendi = taslakKendi(user.id);
    taslakHazir.current = user.id;
    setForm(kendi ? { ...initialForm, ...kendi } : initialForm);
    setDraftRestored(!!kendi);
    taslakDevral(user.id).then((kalan) => {
      if (iptal || !kalan) return;
      setForm({ ...initialForm, ...kalan });
      setDraftRestored(true);
    });
    return () => {
      iptal = true;
      // Aynı kişi yeniden girince boş form, taslağı okunmadan onun yerine yazılmasın.
      taslakHazir.current = "";
      setForm(initialForm);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- taslak yalnız kullanıcı değişince geri yüklenir
  }, [user?.id, user?.mustChange]);
  // Çizimle aynı anda yazılır: arka plandaki yavaş sekme kapanınca son harfler kaybolmasın.
  React.useLayoutEffect(() => {
    if (!user || user.mustChange) return;
    if (taslakHazir.current === user.id) taslakYaz(user.id, form);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- taslak form ya da kullanıcı değişince yazılır
  }, [form, user?.id]);
  function clearDraft() {
    if (user) taslakYaz(user.id, null);
    setDraftRestored(false);
  }
  useEffect(() => {
    const w = window as any,
      rol = w.ivmeErkenRol;
    w.ivmeHazir = true;
    delete w.ivmeErkenRol;
    delete document.documentElement.dataset.rolBekliyor;
    if (typeof rol === "string" && ilk) auth("showcase:" + rol);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız açılışta bir kez
  }, []);
  const kampanyaOncesi = React.useRef<{ category: string; operation: string } | null>(null);
  const hasDraft = !!(form.title || form.problem || form.solution);
  const [cikiliyor, setCikiliyor] = useState(false);
  /** Yeni öneri taslağı cihazda saklandığı için sorulmaz (saklanamadıysa sorulur). Kaydedilmemiş madde ya da uygulanmamış taslak varken çıkış sorulur: çıkış bekleyenleri bırakır (lib/istek.ts). */
  async function cikisIste() {
    setCikiliyor(true);
    try {
      if ((await kaydedilmemisKaldi()) || taslakEksik()) open("cikis");
      else await auth("logout");
    } finally {
      setCikiliyor(false);
    }
  }
  async function auth(action: string) {
    setBusy(true);
    setError("");
    try {
      if (action === "password" && pw.password !== pw.confirm)
        throw Error("Yeni şifreler eşleşmiyor.");
      const r = await fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            action === "password"
              ? { action, ...pw }
              : action === "logout"
                ? { action }
                : action.startsWith("showcase:")
                  ? { action: "showcase", username: action.slice(9) }
                  : login,
          ),
        }),
        b: any = await r.json();
      if (!r.ok) throw Error(b.error);
      if (action.startsWith("showcase:") && b.user) {
        olc("olay", "oturum:giris");
        olc("olay", "rol:" + action.slice(9));
      }
      kisiyiAc(b.user || null);
      durumYaz(null);
      if (action === "logout") {
        setLogin({ username: demo ? "admin" : "", password: "" });
        setPw({ oldPassword: "", password: "", confirm: "" });
      }
    } catch (e: any) {
      setError(hataMetni(e));
    } finally {
      setBusy(false);
    }
  }
  async function command(
    data: any,
    close = true,
    success?: string | ((b: any) => string),
    surum = version,
  ) {
    // undefined: başka işlem sürüyor, istek hiç gitmedi. Tanımlar'daki kayıtlar bunu görüp sırasını bekler (app/otomatik-kayit.tsx).
    if (!sahip.acik) return null;
    if (gonderiliyor.current === sahip) return undefined;
    gonderiliyor.current = sahip;
    eskidi.current = false;
    setBusy(true);
    setError("");
    while (kendiSurumum.current.has(surum)) surum = kendiSurumum.current.get(surum)!;
    try {
      const r = await apiIstek("/api/command", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // yenile: değişen kayıtlar aynı yanıtta gelir; kaydetmenin ardından ikinci istek beklenmez (kör test, 29 Aralık 2026).
          body: JSON.stringify({ ...data, version: surum, yenile: durumSorgusu() }),
        }, sahip),
        b: any = await r.json();
      if (!r.ok) {
        if (r.status === 409) {
          eskidi.current = true;
          await refresh(true);
        }
        throw Error(b.error);
      }
      if (b.version === surum + 1) kendiSurumum.current.set(surum, b.version);
      // Ölçüm: yalnızca işlemin adı (ör. "islem:create"); içeriği gönderilmez.
      if (typeof data?.action === "string") olc("olay", "islem:" + data.action);
      if (b.durum) durumIsle(b.durum);
      else await refresh();
      if (close) setModal(null);
      // Boş metin: kendi durumunu gösteren ekran (Tanımlar, otomatik kayıt) bildirim istemez.
      if (success !== "")
        alert(
          typeof success === "function"
            ? success(b)
            : success || "İşlem kaydedildi.",
        );
      return b;
    } catch (e: any) {
      if (sahip.acik) setError(hataMetni(e));
      return null;
    } finally {
      // Yeni hâl çizilmeden sıra verilirse bekleyen kayıt eski sürümle gidip boşuna 409 alıyordu (en çok yarım saniye beklenir).
      for (let i = 0; i < 20 && sahip.acik && cizilenSurum.current !== versionRef.current; i++) await new Promise((r) => setTimeout(r, 25));
      if (gonderiliyor.current === sahip) gonderiliyor.current = null;
      if (sahip.acik) setBusy(false);
    }
  }
  function open(type: string, data: any = {}) {
    setError("");
    setDraft(data);
    setModal({ type, surum: version, ilk: pencereKaydi(type, data, state, detail), iz: kararIzi(type, data, state, detail) });
  }
  /** Pencere açıkken kayıt değiştiyse dokunulmayan alanları günceller. Aynı alan iki yerde değiştiyse ya da karar verilen
   * öneri değiştiyse söyler ve durur; yazılan ekranda kalır, ikinci kaydediş bilerek yapılmış sayılır. */
  function pencereyiHazirla(taslak: any): { veri: any; surum: number } | null {
    const s = stateRef.current,
      surum = versionRef.current;
    if (surum === modal.surum) return { veri: taslak, surum };
    const oneriVar = !detail || !!s?.proposals.some((x) => x.id === detail);
    const guncel = pencereKaydi(modal.type, taslak, s, detail),
      iz = kararIzi(modal.type, taslak, s, detail);
    // İndirilmemiş (arşivdeki) ya da listeden çıkmış öneri: değişip değişmediğini sunucu söyler.
    if (!oneriVar && !eskidi.current) return { veri: taslak, surum: modal.surum };
    let veri = taslak,
      cakisan: string[] = [];
    if (modal.ilk && guncel) ({ veri, cakisan } = pencereBirlestir(modal.type, modal.ilk, taslak, guncel));
    const degisti = iz !== modal.iz || (!oneriVar && eskidi.current) || (!!modal.ilk && !guncel);
    if (!cakisan.length && !degisti) return { veri, surum };
    setDraft(veri);
    setModal({ ...modal, surum, ilk: guncel, iz });
    const goster = (k: string) => {
      const x = guncel?.[k];
      const y =
        k === "amount"
          ? money(Number(x) || 0)
          : k === "costItems"
            ? money(Object.values(x || {}).reduce((a: number, v) => a + (Number(v) || 0), 0))
            : ["due", "from", "to"].includes(k)
              ? x
                ? gunYaz(x)
                : "—"
              : typeof x !== "string"
                ? ""
                : ["owner", "pre", "operationOwner", "gain", "score"].includes(k)
                  ? who(x)
                  : translate(x.trim().replace(/\.$/, ""));
      return translate(PENCERE_ALANI[k] || "Öteki alanlar") + (y ? ": " + (y.length > 120 ? y.slice(0, 120) + "…" : y) : "");
    };
    setError(
      cakisan.length
        ? cevir("Bu kaydı sen pencereyi açtıktan sonra başkası değiştirdi. Şu anki hâli: {0}.", cakisan.map(goster).join(" · ")) +
            " " +
            cevir("Yazdıkların duruyor; yeniden kaydedersen seninki geçerli olur.")
        : cevir("Bu öneri sen pencereyi açtıktan sonra değişti. Güncel hâline bakıp yeniden kaydet; yazdıkların duruyor."),
    );
    return null;
  }
  // Vitrinde ortak ölçümün penceresi, kurum kurulumunda ağ isteği göndermeyen şablonun penceresi açılır.
  const geriBildirimAc = (yer: string) =>
    olcumHazir ? olc("geriBildirimAc", yer) : window.geriBildirim?.ac();
  /** Kişi menüden ekran seçti mi: yenilenen sayfada veri gelince önceki ekran geri açılırken bu seçim ezilmez. */
  const menudenSecti = React.useRef(false);
  function menudenGit(p: string) {
    menudenSecti.current = true;
    navigate(p);
  }
  function navigate(p: string) {
    // Yönlendirici: yetkisi olmayan ekrana (geri tuşu, geçmiş kaydı, eski bağlantı) gidilmez, başlangıç ekranına dönülür.
    if (p === "reports" && !preOnly && !raporGorur(user)) p = "overview";
    if (preOnly && (p === "overview" || p === "reports"))
      p =
        user?.role === "reward" &&
        (!!state?.settings?.rewards?.enabled || (state?.rewards || []).length > 0 || Object.keys(state?.arsiv?.oduller || {}).length > 0)
          ? "rewards"
          : "tasks";
    window.scrollTo({ top: 0, behavior: "instant" });
    // Okunmuş bildirim yeni ekranın üstünde kalmaz; işlemin kendisi ekran değiştirdiyse yeni bildirim durur.
    if (Date.now() - bildirimSuresi.current.an > 600) setToast("");
    if (p === "new") setFormStep(1);
    setPage(p);
    setMobile(false);
    setSearch("");
    setStatusFilter("");
    setUnitFilter("");
    setOpFilter("");
    setDeptFilter("");
    setDirFilter("");
    setAuthorFilter("");
    setOwnerFilter("");
    setCatFilter("");
    setLocFilter("");
    setPageNo(1);
    // İşlerim: en uzun bekleyen önce; diğer listeler: en yeni önce.
    setSortBy(
      p === "tasks" ? { key: "wait", dir: -1 } : { key: "created", dir: -1 },
    );
    setFromFilter("");
    setToFilter("");
    setSelected([]);
    setListTab(p === "list" && isPre ? "mine" : p === "list" && preOnly ? "reviewed" : "all");
    setError("");
  }
  // Giriş yapılınca herkes kendi başlangıç ekranına gelir (önceki kullanıcının ekranı kalmaz).
  useEffect(() => {
    if (user) navigate("overview");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız kullanıcı değişince
  }, [user?.id]);
  // Ekip lideri ekibini kaybederse (ya da kişi listesi sonradan gelirse) Raporlar açık kalmaz: boş ekran yerine başlangıç ekranı.
  useEffect(() => {
    if (page === "reports" && state && users.length && !raporlar) navigate("overview");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız yetki ya da ekran değişince
  }, [page, raporlar, !!state, users.length]);
  useBackButton({
    user: user?.id,
    ready: !!state && !!user && !user.mustChange,
    secildi: menudenSecti,
    page,
    detail,
    top: !!modal || mobile,
    closeTop: () => {
      setModal(null);
      setMobile(false);
      setError("");
    },
    go: (to, id) => {
      if (to !== page) navigate(to);
      if (id && (state?.arsiv || state?.proposals.some((x) => x.id === id))) {
        selectDetail(id);
        setDetailStack((s) => (s.includes(id) ? s.slice(0, s.indexOf(id) + 1) : [id]));
      } else {
        setDetail(null);
      }
    },
  });
  const proposals = state?.proposals || [],
    p = proposals.find((x) => x.id === detail),
    active = proposals.filter((p) => !CLOSED.includes(p.status)),
    // Günü gelen kazanç kontrolü tamamlanmış kayıtta da iştir (Tanımlar › Kazanç kontrolü; varsayılan kapalı)
    kontrol = (x: Proposal) => gainCheckDue(x, state, users),
    myTasks = proposals.filter(
      (p) =>
        kontrol(p)?.owner === user?.id ||
        (!CLOSED.includes(p.status) && (
        p.owner === user?.id ||
        p.actions.some(
          (a) =>
            a.owner === user?.id &&
            !["Tamamlandı", "İptal edildi", "Yapılamadı"].includes(a.status),
        ) ||
        p.support.some(
          (a) =>
            a.owner === user?.id &&
            !["Tamamlandı", "İptal edildi", "Yapılamadı"].includes(a.status),
        ))),
    );
  const suzgec = {
    search,
    status: statusFilter,
    unit: unitFilter,
    op: opFilter,
    dept: deptFilter,
    dir: dirFilter,
    author: authorFilter,
    owner: ownerFilter,
    cat: catFilter,
    loc: locFilter,
    from: fromFilter,
    to: toFilter,
    tab: listTab,
  };
  const suzgecAnahtari = JSON.stringify(suzgec);
  const filtered = React.useMemo(
    () => (page === "tasks" ? myTasks : proposals).filter(listeSuz(suzgec, user?.id, who)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- süzgeç nesnesi her çizimde yeni; içeriği anahtarla izlenir
    [suzgecAnahtari, state, users, user?.id, page],
  );
  // Liste sıralaması ve sayfalama (Raporlar sayfası "filtered" listesini sırasız kullanmaya devam eder).
  const stageRank = (st: string) => {
    const i = STAGES.indexOf(st);
    return i >= 0
      ? i
      : st === "Revizyon bekliyor"
        ? 0.5
        : st === "Kazanç düzeltmesi bekliyor"
          ? 4.5
          : 9;
  };
  const sortValue = (p: Proposal): string | number =>
    ({
      created: p.created,
      id: Number(p.id.split("-").at(-1)) || 0,
      title: p.title.toLocaleLowerCase("tr"),
      author: who(p.author).toLocaleLowerCase("tr"),
      status: stageRank(p.status),
      owner: CLOSED.includes(p.status)
        ? "\uffff"
        : who(p.owner).toLocaleLowerCase("tr"),
      // Şu anki saat katılmaz: hesap sürerken saat ilerleyince aynı anda aşama değiştiren iki öneri rastgele yer değiştiriyordu.
      wait: CLOSED.includes(p.status) ? -Infinity : -Date.parse(p.stageAt),
    })[sortBy.key] ?? p.created;
  const sorted = React.useMemo(
    () =>
      filtered
        .map((p) => [sortValue(p), p] as const)
        .sort(
          ([x, a], [y, b]) =>
            (x < y ? -1 : x > y ? 1 : 0) * sortBy.dir || (a.created < b.created ? 1 : a.created > b.created ? -1 : a.id < b.id ? 1 : -1),
        )
        .map(([, p]) => p),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sıra değeri yalnız bunlara bağlı
    [filtered, sortBy.key, sortBy.dir, users],
  );
  // Büyük kurum: eski kayıtlardan yalnız açık ekranın gerektirdiği kadarı istenir.
  const arsiv = state?.arsiv;
  const arsivQ = page === "list" ? arsivSorgusu(suzgec) : null;
  // Eskiler yeniden eskiye gelir; bu iki sıralamada ilk sayfalar için hepsi gerekmez.
  const sirayla = (sortBy.key === "created" && sortBy.dir === -1) || (sortBy.key === "wait" && sortBy.dir === -1);
  const [panoBas, setPanoBas] = useState("");
  const [indirilecek, setIndirilecek] = useState(false);
  const arsivIstek: ArsivIstek | null = !arsiv
    ? null
    : ["reports", "definitions"].includes(page)
      ? { q: "", adet: Infinity }
      : page === "dashboard"
        ? { q: "", tarih: panoBas || "0" }
        : page === "overview" && user?.role === "employee"
          ? { q: "kapsam=mine", adet: Infinity }
          : arsivQ !== null
            ? { q: arsivQ, adet: sirayla && !indirilecek ? pageNo * pageSize : Infinity }
            : null;
  const eskiler = useArsiv(arsiv, arsivIstek, (gelen, sinir) =>
    durumYaz((s) => (s?.arsiv?.sinir === sinir ? arsivEkle(s, gelen) : s)),
  );
  // Listede yalnız sırası kesinleşen kayıtlar görünür: henüz inmeyen daha yeni bir kaydın önüne geçen olmaz.
  const listede = !arsiv || page !== "list" || !arsivIstek || eskiler.yol?.bitti
    ? sorted
    : sorted.filter((p) => {
        const son = eskiler.yol?.son || { tarih: arsiv.sinir, id: "" };
        const gelmis = p.created > son.tarih || (p.created === son.tarih && p.id >= son.id);
        return sortBy.key === "wait" && !arsivde(p, arsiv.sinir) ? true : gelmis;
      });
  const listeToplam =
    !arsiv || page !== "list"
      ? sorted.length
      : sorted.filter((p) => !arsivde(p, arsiv.sinir)).length +
        (arsivQ === null ? 0 : (eskiler.yol?.toplam ?? (arsivQ ? 0 : arsiv.toplam)));
  /** Bütün öneriler içinde koşula uyanların sayısı: indirilmemiş eskiler özetten eklenir. */
  const say = (kosul: (p: Proposal) => boolean, eskiden: number) =>
    proposals.filter((p) => !arsivde(p, arsiv?.sinir) && kosul(p)).length + eskiden;
  // Ayrıntı: listede kısa duran ya da hiç inmemiş eski kayıt açılınca tamamı istenir.
  const ayrintiEksik = !!detail && !!arsiv && (!p || !!p.kisa);
  useEffect(() => {
    if (!ayrintiEksik) return;
    let canli = true;
    apiIstek("/api/arsiv?id=" + encodeURIComponent(detail!), { cache: "no-store" })
      .then(async (r) => {
        const b: any = await r.json();
        if (!r.ok) throw Error(b.error);
        if (canli)
          durumYaz((s) =>
            s
              ? {
                  ...s,
                  proposals: [...s.proposals.filter((x) => x.id !== b.oneri.id), b.oneri],
                  rewards: odulEkle(s.rewards, b.oduller),
                }
              : s,
          );
      })
      .catch((e) => {
        if (!canli) return;
        setDetail(null);
        alert(hataMetni(e), true);
      });
    return () => {
      canli = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız eksik ayrıntı değişince istenir
  }, [ayrintiEksik, detail]);
  useEffect(() => {
    if (!indirilecek || eskiler.yukleniyor) return;
    setIndirilecek(false);
    if (!eskiler.hata) download();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- eskiler tamamlanınca bir kez indirir
  }, [indirilecek, eskiler.yukleniyor]);
  const onerenler = React.useMemo(
    () => new Set([...(state?.proposals || []).map((p) => p.author), ...(state?.arsiv?.onerenler || [])]),
    [state],
  );
  // Süzgeçle ilk sayfa gelmeden toplam bilinmez; yarım sayı yerine arandığı yazılır.
  const araniyor = eskiler.yukleniyor && !eskiler.yol && !!arsivQ;
  const pageCount = Math.max(1, Math.ceil(listeToplam / pageSize));
  const currentPage = Math.min(pageNo, pageCount);
  const paged = listede.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const activeFilterCount = [
    statusFilter,
    unitFilter,
    opFilter,
    deptFilter,
    dirFilter,
    authorFilter,
    ownerFilter,
    catFilter,
    locFilter,
    fromFilter,
    toFilter,
  ].filter(Boolean).length;
  const isEmployee = user?.role === "employee";
  const mine = proposals
    .filter(
      (p) =>
        p.author === user?.id || (p.coAuthors || []).includes(user?.id || ""),
    )
    .sort(
      (a, b) =>
        Number(b.status === "Revizyon bekliyor") -
          Number(a.status === "Revizyon bekliyor") ||
        b.created.localeCompare(a.created),
    );
  // İlk yıl brüt kazanç: aylık × 12, yıllık, tek seferlik; rapor oluşturucunun "İlk yıl kazanç" ölçüsüyle aynı
  // sayı (lib/model.ts approvedGainTotals). Onay bekleyen kazanç ayrıca yazılır.
  const kazanc = approvedGainTotals(proposals.filter((p) => !arsivde(p, arsiv?.sinir)));
  const annual = kazanc.firstYear + Math.round(arsiv?.kazanc || 0),
    pendingAnnual = kazanc.pending + Math.round(arsiv?.bekleyen || 0);
  function openWork(item: Proposal) {
    setCommentText("");
    setDetail(item.id);
    setDetailStack([item.id]);
    setDetailTab(nextStep(item, user?.id || "", kontrol(item)).tab);
    setError("");
  }
  function selectDetail(id: string) {
    setCommentText("");
    setDetail(id);
    setDetailStack((s) => (detail && detail !== id ? [...s, id] : [id]));
    setDetailTab("summary");
    setError("");
  }
  /** Sorumlusu girilmemiş bölümler yöneticinin bekleyen işidir (29 Aralık 2026 kararı). */
  const atamaKarti = () => {
    const eksik = admin ? (state?.matrix || []).filter(eksikGorev) : [];
    const bekleyen = proposals.filter((p) => !p.owner && !CLOSED.includes(p.status) && p.status !== SAFETY).length;
    return eksik.length ? (
      <button className="draft-resume stranded-alert" onClick={() => navigate("matrix")}>
        <span className="metric-icon pale-orange">
          <AlertCircle size={20} />
        </span>
        <div>
          <b>{eksik.length} bölüm sorumlu bekliyor</b>
          <small>
            {eksik.map((r) => r.operation).join(", ")}
            {bekleyen > 0 && " · " + bekleyen + " öneri havuzda bekliyor"}
          </small>
        </div>
        <ArrowRight size={18} />
      </button>
    ) : null;
  };
  const riskCard = () => {
                  const risk = proposals.filter(
                    (x) =>
                      x.status === SAFETY &&
                      x.safety &&
                      !x.safety.done &&
                      (admin || x.safety.to === user?.id),
                  );
                  return risk.length > 0 ? (
                    <button
                      className="draft-resume stranded-alert"
                      onClick={() => selectDetail(risk[0].id)}
                    >
                      <span className="metric-icon pale-orange">
                        <AlertCircle size={20} />
                      </span>
                      <div>
                        <b>{risk.length} acil güvenlik riski bekliyor</b>
                        <small>{risk[0].title}</small>
                      </div>
                      <ArrowRight size={18} />
                    </button>
                  ) : null;
  };
  function showList(status = "", unit = "") {
    navigate("list");
    setStatusFilter(status);
    setUnitFilter(unit);
  }
  function download() {
    const gelir = (p: Proposal) => p.gain?.valid && parasal(p.gain);
    excelIndir(getLocale() === "en" ? "ivme-suggestions" : "ivme-oneriler", [
      {
        ad: "Öneriler",
        satirlar: [
          [
            "Öneri no", "Başlık", "Gönderim tarihi", "Öneren", "Departman", "Müdürlük", "Bölüm", "İyileştirme alanı", "Alt sınıf",
            "Öneri tipi", "Lokasyon", "Durum", "Sorumlu", "Beklenen birimler", "Destek talep no", "Kampanya", "Anonim",
            "Kazanç türü", "Kazanç", "Dönem", "Uygulama maliyeti", ...MALIYET_KALEMLERI.map(([, ad]) => ad), "İlk yıl net kazanç", "Onay",
            "Yaygınlaştırma", "Puan", "Puan sınıfı", "Hızlı kaizen", "Ret nedeni", "Aşamada geçen gün", "Gecikme (gün)",
          ],
          ...filtered.map((p) => [
            p.id,
            p.title,
            trGunuIso(p.created),
            who(p.author),
            p.department,
            p.directorate,
            p.operation,
            p.category,
            p.subcategory || "",
            p.proposalType || "",
            p.location || "",
            p.status,
            who(p.owner),
            waiting(p).join(", "),
            supportWaits(p)
              .filter((w) => w.ticket)
              .map((w) => w.unit + ": " + w.ticket)
              .join(", "),
            state?.settings?.campaigns?.find((c) => c.id === p.campaign)?.title || "",
            p.anonymous ? "Evet" : "",
            p.gain?.valid ? p.gain.type : "",
            gelir(p) ? Number(p.gain.amount) : "",
            gelir(p) ? p.gain.period : "",
            p.gain?.valid && (gelir(p) || p.gain.cost > 0) ? Number(p.gain.cost) : "",
            ...MALIYET_KALEMLERI.map(([k]) => (p.gain?.valid && p.gain.costItems?.[k]) || ""),
            gelir(p) ? gainFigures(p.gain).net : "",
            p.gain?.approved ? "Onaylı" : "",
            yaygMetni(p),
            p.score?.valid ? Number(p.score.total) : "",
            p.score?.valid ? (isLegacyScore(p.score) ? "Eski tablo" : scoreGrade(p.score, scoringOf(state).grades)) : "",
            p.quickKaizen ? "Evet" : "",
            p.rejectReason || "",
            CLOSED.includes(p.status) ? "" : stageDays(p.stageAt),
            overdueDays(p) || "",
          ]),
        ],
        notlar: ["İlk yıl net kazanç: aylık kazancın 12 katı, yıllık ya da tek seferlik kazancın kendisi, eksi maliyet. Yalnız parasal kazançta hesaplanır."],
      },
    ]);
  }
  async function attachments(files: FileList | null) {
    if (!files) return;
    setError("");
    const items: { name: string; data: string }[] = [];
    for (const f of Array.from(files)) {
      const isImage = fotografMi(f);
      if (!isImage && f.type !== "application/pdf") {
        setError("Yalnızca fotoğraf veya PDF eklenebilir.");
        return;
      }
      if (!isImage && f.size > MAX_ATTACHMENT) {
        setError(
          "PDF dosyası en fazla 500 KB olabilir. Daha küçük bir PDF seç veya sayfanın fotoğrafını ekle.",
        );
        return;
      }
      if (isImage && f.size > 25_000_000) {
        setError(
          "Fotoğraf çok büyük (25 MB üstü). Telefon kamerasıyla yeniden çekmeyi dene.",
        );
        return;
      }
      try {
        // Telefon fotoğrafları birkaç MB olduğu için tarayıcıda küçültülür ve 500 KB altına indirilir.
        const data = isImage ? await shrinkImage(f) : await readAsDataUrl(f);
        const name = isImage
          ? f.name.replace(/\.(png|jpe?g|webp|hei[cf])$/i, "") + ".jpg"
          : f.name;
        items.push({ name, data });
      } catch {
        setError(
          /\.hei[cf]$/i.test(f.name)
            ? "Bu tarayıcı iPhone'un HEIC fotoğrafını açamıyor. Fotoğrafı JPG olarak kaydedip ekle."
            : "Dosya okunamadı. Başka bir dosya dene.",
        );
        return;
      }
    }
    // En fazla 3 dosya: sığmayanlar sessizce atılmaz, adlarıyla söylenir (hata defteri "Fazla seçilen fotoğraflar söylenmeden atıldı").
    // Aynı dosya ikinci kez eklenmez; üç dosyalık hakkı boşa harcıyordu.
    const ayni: string[] = [];
    for (let i = items.length - 1; i >= 0; i--)
      if ([...form.attachments, ...items.slice(0, i)].some((x) => x.data === items[i].data)) ayni.unshift(...items.splice(i, 1).map((x) => x.name));
    if (ayni.length) setError("Bu dosya zaten ekli: " + ayni.join(", ") + ".");
    const room = Math.max(0, 3 - form.attachments.length);
    const dropped = items.slice(room).map((x) => x.name);
    if (dropped.length)
      setError(
        "En fazla 3 dosya eklenebilir. Eklenmeyen dosyalar: " + dropped.join(", ") + ".",
      );
    setForm((form) => ({
      ...form,
      attachments: [...form.attachments, ...items].slice(0, 3),
    }));
  }
  // Başkası adına giriş yalnız kendi ekibinden biri için (lib/model.ts › canEnterFor, sunucu da aynı kuralı uygular).
  const ekipArkadaslari = user ? sortedUsers.filter((x) => canEnterFor(user, x)) : [];
  // Kişi seçimleri yazdıkça süzülen listeyle yapılır (ad · departman · rol).
  const userSelect = (
    value: string,
    onChange: (v: string) => void,
    optional = false,
    only?: (x: any) => boolean,
  ) => (
    <PersonPicker
      users={only ? sortedUsers.filter(only) : sortedUsers}
      value={value || ""}
      onChange={onChange}
      required={!optional}
    />
  );
  if (boot)
    return (
      // Sunucu bu ekranı Türkçe çizer; tarayıcı seçili dile çevirir (lib/i18n.ts). Fark beklenen bir durumdur.
      <div className="loading" suppressHydrationWarning>
        <LoaderCircle className="spin" />
        İvme açılıyor…
      </div>
    );
  if (!user)
    return (
      <main className="login-wrap">
        <LanguageSwitch className="login-lang" />
        <section className="login-story">
          <div className="brand">
            <span className="brand-mark">
              <ChartNoAxesCombined />
            </span>
            ivme<span className="brand-dot">.</span>
          </div>
          <span className="eyebrow">ÖNERİ VE KAİZEN MERKEZİ</span>
          <h1>
            Küçük bir fikir.
            <br />
            <em>Büyük bir değişim.</em>
          </h1>
          <p>
            Sahayı en iyi sen tanıyorsun. İyileştirmeyi başlat,
            <br />
            fikrinin yarattığı etkiyi birlikte büyütelim.
          </p>
          <div className="story-flow">
            Fikir <ArrowRight size={16} /> Aksiyon <ArrowRight size={16} />{" "}
            Kazanım
          </div>
          <div className="story-note">
            <ShieldCheck size={18} /> Öneriden sonuca tek akış · Telefondan ve
            masaüstünden
          </div>
        </section>
        <section className="login-form">
          <h1 className="sr-only">İvme · Öneri ve Kaizen Merkezi girişi</h1>
          <div className="mobile-brand">ivme.</div>
          {showcase && (
            <div className="showcase-login">
              <span className="eyebrow">CANLI DEMO</span>
              <h2>Bir rol seç, hemen dene</h2>
              <p>
                Örnek bir şirketin önerileriyle çalışan gerçek uygulama. Şifre
                gerekmez; sana özel bir alan açılır, başka ziyaretçiler göremez.
                Veriler her gece silinir, e-posta gönderilmez.
              </p>
              {error && (
                <div className="error" role="alert">
                  {error}
                </div>
              )}
              {/* Giriş ekranı HTML'de hazır gelir; betik yüklenmeden basılan rol burada saklanır, aşağıdaki etki girişi yapar. */}
              <script dangerouslySetInnerHTML={{ __html: ERKEN_ROL }} />
              <ul className="showcase-roles">
                {showcase.map((r) => (
                  <li key={r.username}>
                    <button
                      data-rol={r.username}
                      disabled={busy}
                      onClick={() => auth("showcase:" + r.username)}
                    >
                      <b>{r.label}</b>
                      <small>{r.hint}</small>
                      <ArrowRight size={17} aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
              <small className="login-foot">
                Bu demo bir portföy çalışmasıdır · ysfdurak.com
              </small>
              {altDemo && (
                <small className="login-foot alt-demo">
                  <a href={altDemo.url} lang={altDemo.lang}>
                    {altDemo.label}
                  </a>
                </small>
              )}
            </div>
          )}
          {!showcase && (
            <>
              <span className="eyebrow">BİRLİKTE DAHA İYİYE</span>
              <h2>Hoş geldin</h2>
              <p>Önerilerini ve çalışmalarını takip etmek için giriş yap.</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  auth("login");
                }}
              >
                <Field label="Kullanıcı adı">
                  <input
                    autoComplete="username"
                    value={login.username}
                    onChange={(e) =>
                      setLogin({ ...login, username: e.target.value })
                    }
                    required
                  />
                </Field>
                <Field label="Şifre">
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={login.password}
                    onChange={(e) =>
                      setLogin({ ...login, password: e.target.value })
                    }
                    required
                    placeholder="Şifreni gir"
                  />
                </Field>
                {error && <div className="error">{error}</div>}
                <button className="primary full" disabled={busy}>
                  {busy ? (
                    <LoaderCircle className="spin" size={18} />
                  ) : (
                    <>
                      Giriş yap <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
              {demo && (
                <div className="demo-box">
                  <b>Çalışan demo</b>
                  <p>
                    Başlangıç şifresi: <code>Kaizen123!</code>
                    <br />
                    İlk girişte değiştirmen istenir.
                  </p>
                  <label>
                    Denemek istediğin rol
                    <select
                      value={login.username}
                      onChange={(e) =>
                        setLogin({ ...login, username: e.target.value })
                      }
                    >
                      {[
                        ["admin", "Yönetici · tüm akış"],
                        ["calisan", "Öneri veren"],
                        ["on.degerlendirme", "Ön değerlendirme"],
                        ["operasyon", "Bölüm sorumlusu"],
                        ["kazanc", "Kazanç girişi"],
                        ["mudur", "Müdür onayı"],
                        ["puanlama", "Puanlama"],
                        ["it", "IT desteği"],
                        ["teknik", "Teknik İşler"],
                      ].map(([v, t]) => (
                        <option key={v} value={v}>
                          {t} ({v})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
              <small className="login-foot">
                <Smartphone size={15} /> Telefonda öner · <Monitor size={15} />{" "}
                Masaüstünde yönet
              </small>
            </>
          )}
        </section>
      </main>
    );
  if (user.mustChange)
    return (
      <div className="password-page">
        <div className="password-card">
          <span className="brand-mark">
            <ShieldCheck />
          </span>
          <h2>Şifreni kişiselleştir</h2>
          <p>
            Merhaba {user.name}. İlk girişini tamamlamak için başlangıç şifreni
            değiştir.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              auth("password");
            }}
          >
            <Field label="Mevcut şifre">
              <input
                type="password"
                autoComplete="current-password"
                value={pw.oldPassword}
                onChange={(e) => setPw({ ...pw, oldPassword: e.target.value })}
                required
              />
            </Field>
            <Field
              label="Yeni şifre"
              hint="En az 10 karakter; başlangıç şifresinden farklı olmalı."
            >
              <input
                type="password"
                minLength={MIN_METIN}
                autoComplete="new-password"
                value={pw.password}
                onChange={(e) => setPw({ ...pw, password: e.target.value })}
                required
              />
            </Field>
            <Field label="Yeni şifre tekrar">
              <input
                type="password"
                autoComplete="new-password"
                value={pw.confirm}
                onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
                required
              />
            </Field>
            {error && <div className="error">{error}</div>}
            <button className="primary full" disabled={busy}>
              Şifremi değiştir ve devam et <ArrowRight size={17} />
            </button>
          </form>
          <button className="text-button" onClick={() => auth("logout")}>
            Girişe dön
          </button>
        </div>
      </div>
    );
  return (
    <div className="app">
      <aside
        className={"sidebar " + (mobile ? "mobile-open" : "")}
        aria-label="Ana menü"
        inert={!!detail || !!modal}
      >
        <div className="brand">
          <span className="brand-mark">
            <ChartNoAxesCombined />
          </span>
          ivme<span className="brand-dot">.</span>
          <button
            className="icon-button close-nav"
            onClick={() => setMobile(false)}
            aria-label="Menüyü kapat"
          >
            <X />
          </button>
        </div>
        <div className="workspace-label">
          <span className="workspace-icon">
            <Building2 size={17} />
          </span>
          <div>
            <b>{orgName}</b>
            <small>Öneri & Kaizen Merkezi</small>
          </div>
          <ChevronDown size={15} />
        </div>
        <span className="nav-caption">MENÜ</span>
        <nav>
          {(preOnly
            ? TASK_NAV.map((id) => NAV.find((n) => n[0] === id)!)
            : NAV
          ).filter(
            ([id]) =>
              (admin || !["matrix", "users", "definitions"].includes(id)) &&
              (canManage || id !== "dashboard") &&
              (raporlar || id !== "reports") &&
              (id !== "recognition" ||
                state?.settings?.recognition !== false) &&
              (id !== "rewards" ||
                ((admin || user.role === "reward") &&
                  (!!state?.settings?.rewards?.enabled ||
                    (state?.rewards || []).length > 0 ||
                    Object.keys(state?.arsiv?.oduller || {}).length > 0))),
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              data-ekran={id}
              className={page === id ? "active" : ""}
              onClick={() => menudenGit(id)}
            >
              <Icon size={19} />
              {label}
              {id === "tasks" && myTasks.length > 0 && (
                <span className="nav-count">{myTasks.length}</span>
              )}
            </button>
          ))}
        </nav>
        <button className="sidebar-new" data-ekran="new" onClick={() => menudenGit("new")}>
          <Plus size={19} /> Yeni öneri oluştur
        </button>
        <div className="sidebar-bottom">
          {(olcumHazir || yerelGeriBildirim) && (
            <button
              type="button"
              className="sidebar-feedback"
              onClick={() => geriBildirimAc(detail ? "detay" : page)}
            >
              <MessageSquare size={17} /> Geri bildirim ver
            </button>
          )}
          {olcumHazir && (
            <a
              className="sidebar-privacy"
              href={getLocale() === "en" ? "https://ysfdurak.com/en/privacy/" : "https://ysfdurak.com/tr/gizlilik/"}
              rel="noopener"
            >
              Gizlilik
            </a>
          )}
          <div className="pilot-label">
            <i />{" "}
            {showcase
              ? "Canlı demo · sana özel alan · her gece silinir"
              : demo
                ? orgName + " pilot sürümü"
                : orgName}
          </div>
        </div>
        {/* Kısa ekranda menü kayar; ad, çıkış ve dil düğmesi hep görünür (globals.css › .sidebar-hesap). */}
        <div className="sidebar-hesap">
          <div className="profile">
            <Avatar name={user.name} />
            <div>
              <b>{user.name}</b>
              <small>{ROLES[user.role]}</small>
            </div>
            {/* Vitrinde bildirim tercihi sunucuda kapalı (myPrefs reddedilir) ve e-posta gönderilmez; düğme gösterilmez. */}
            {!showcase && (
              <button
                aria-label="Bildirim tercihim"
                title="Bildirim tercihim"
                className="icon-button"
                onClick={() =>
                  open("prefs", { notify: user.notify || "instant" })
                }
              >
                <Bell size={17} />
              </button>
            )}
            <button
              aria-label="Çıkış yap"
              title="Çıkış yap"
              className="icon-button"
              disabled={cikiliyor}
              onClick={cikisIste}
            >
              <LogOut size={17} />
            </button>
          </div>
          <LanguageSwitch className="side-lang" />
          {/* Bu demonun önerileri Türkçedir; dili çevirmek yalnız ekranı çevirir. Örnek verisi de İngilizce olan demo ayrı adrestedir. */}
          {altDemo && getLocale() === altDemo.lang && (
            <a className="alt-demo" href={altDemo.url} lang={altDemo.lang}>
              {altDemo.label}
            </a>
          )}
        </div>
      </aside>
      {mobile && (
        <div className="nav-backdrop" onClick={() => setMobile(false)} />
      )}
      <main className="main" inert={!!detail || !!modal}>
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            aria-label="Menüyü aç"
            onClick={() => setMobile(true)}
          >
            <Menu />
          </button>
          <div className="breadcrumb">
            {orgName} <ChevronRight size={14} />
            <span>
              {page === "new"
                ? "Yeni öneri"
                : NAV.find((x) => x[0] === page)?.[1]}
            </span>
          </div>
          <div className="topbar-right">
            {(olcumHazir || yerelGeriBildirim) && (
              <button
                type="button"
                className="icon-button topbar-feedback"
                aria-label="Geri bildirim ver"
                title="Geri bildirim ver"
                onClick={() => geriBildirimAc(page)}
              >
                <MessageSquare size={17} />
              </button>
            )}
            <span className="sync">
              <i /> Güncel
            </span>
            <span className="header-date">
              {new Date().toLocaleDateString(intlLocale(), {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: saatDilimi(),
              })}
              {saatNotu()}
            </span>
            <Avatar name={user.name} small />
          </div>
        </header>
        {hesapDegisti && (
          <div className="warning" role="alert">
            <AlertCircle size={18} />
            <span>
              Bu tarayıcıda başka bir hesapla giriş yapıldı. Bu sekmede kayıt yapılamaz; yazdığın bir şey varsa kopyala, sonra sayfayı yenile.{" "}
              <button type="button" className="text-button" onClick={() => window.location.reload()}>
                Sayfayı yenile
              </button>
            </span>
          </div>
        )}
        {!state ? (
          <div className="loading">
            {ilkHata || error ? (
              <>
                <p>{ilkHata || error}</p>
                <button
                  onClick={() => {
                    setError("");
                    ilkYukle();
                  }}
                >
                  Tekrar dene
                </button>
              </>
            ) : (
              <>
                <LoaderCircle className="spin" />
                Veriler yükleniyor…
              </>
            )}
          </div>
        ) : (
          <div
            className={
              "content " + (page === "overview" ? "overview-content" : "")
            }
          >
            {error && !modal && page !== "new" && (
              <div className="error global-error" role="alert">
                <AlertCircle size={18} />
                {error}
                <button
                  aria-label="Hata mesajını kapat"
                  onClick={() => setError("")}
                >
                  <X size={16} />
                </button>
              </div>
            )}
            {page === "overview" && (
              <>
                <div className="page-heading">
                  <div>
                    <div className="welcome-label">
                      <span className="live-dot" /> Çalışma merkezim
                    </div>
                    <h1>
                      Merhaba, {user.name.split(" ")[0]}{" "}
                      <span className="wave">✦</span>
                    </h1>
                    <p>Önerilerini ilerlet, ekibinle birlikte iyileştir.</p>
                  </div>
                  <button
                    className="primary hero-create"
                    onClick={() => {
                      setFormStep(1);
                      navigate("new");
                    }}
                  >
                    <Plus size={20} /> Öneri ver
                  </button>
                </div>
                {showcase && (
                  <DemoGuide role={user.username === "ekip.lideri" ? "lead" : user.role} onNavigate={navigate} />
                )}
                {admin && !showcase && (
                  <IlkKurulumHatirlatma state={state} users={users} go={navigate} />
                )}
                {riskCard()}
                {atamaKarti()}
                {admin && strandedUsers.length > 0 && (
                  <button
                    className="draft-resume stranded-alert"
                    onClick={() => navigate("users")}
                  >
                    <span className="metric-icon pale-orange">
                      <AlertCircle size={20} />
                    </span>
                    <div>
                      <b>
                        {strandedUsers.reduce(
                          (a, x) => a + x.w.proposals + x.w.actions,
                          0,
                        )}{" "}
                        açık iş pasif kullanıcıların üzerinde bekliyor
                      </b>
                      <small>
                        {strandedUsers.map((x) => x.u.name).join(", ")} ·
                        Kullanıcılar sayfasından devredebilirsin
                      </small>
                    </div>
                    <ArrowRight size={18} />
                  </button>
                )}
                {hasDraft && (
                  <button
                    className="draft-resume"
                    onClick={() => navigate("new")}
                  >
                    <span className="metric-icon pale-orange">
                      <FileText size={20} />
                    </span>
                    <div>
                      <b>Yarım kalan önerin var</b>
                      <small>
                        {form.title || "Başlıksız taslak"} · Kaldığın yerden
                        devam et
                      </small>
                    </div>
                    <ArrowRight size={18} />
                  </button>
                )}
                {isEmployee && (
                  <section className="panel my-proposals">
                    <div className="section-heading">
                      <div>
                        <span className="section-kicker">ÖNERİLERİM</span>
                        <h2>Önerilerin nerede?</h2>
                      </div>
                      {mine.length > 0 && (
                        <button
                          className="text-button"
                          onClick={() => {
                            navigate("list");
                            setListTab("mine");
                          }}
                        >
                          Tümünü gör <ArrowRight size={16} />
                        </button>
                      )}
                    </div>
                    {mine.length === 0 ? (
                      <div className="empty">
                        <span className="empty-circle">
                          <Lightbulb size={28} />
                        </span>
                        <h3>Henüz önerin yok</h3>
                        <p>
                          Sahada gördüğün bir sorunu 3 kısa adımda öneriye
                          dönüştürebilirsin.
                        </p>
                      </div>
                    ) : (
                      <ul className="my-list">
                        {mine.slice(0, 5).map((item) => {
                          const prog = progressOf(item);
                          return (
                            <li
                              key={item.id}
                              className={
                                item.status === "Revizyon bekliyor"
                                  ? "needs-me"
                                  : ""
                              }
                            >
                              <div className="queue-meta">
                                <span>{item.id}</span>
                                <span>{item.operation}</span>
                              </div>
                              <button
                                className="queue-title"
                                onClick={() => openWork(item)}
                              >
                                {item.title}
                              </button>
                              <div
                                className={"mini-progress " + prog.tone}
                                role="progressbar"
                                aria-label={item.title + " ilerlemesi"}
                                aria-valuemin={0}
                                aria-valuemax={STAGES.length}
                                aria-valuenow={prog.step}
                                aria-valuetext={prog.label}
                              >
                                <i
                                  style={{
                                    width:
                                      (prog.step / STAGES.length) * 100 + "%",
                                  }}
                                />
                              </div>
                              <div className="my-status">
                                <Badge status={item.status} />
                                <span>{prog.label}</span>
                              </div>
                              {(() => {
                                const tk = trackOf(item);
                                // Son işlem metni gerekçeyi içeriyorsa kısa adını yaz (gerekçe alttaki satırda);
                                // metnin sonunda işlemi yapanın adı zaten varsa ikinci kez yazma.
                                const actor = tk.last ? who(tk.last.actor) : "";
                                let lastText = tk.last ? tk.last.text : "";
                                if (tk.reason && lastText.includes(tk.reason.text)) lastText = tk.reason.act;
                                if (actor && lastText.endsWith(" · " + actor)) lastText = lastText.slice(0, -(actor.length + 3));
                                return (
                                  <>
                                    <p className="my-track">
                                      {tk.last && (
                                        <span>
                                          <b>Son işlem:</b>{" "}
                                          {lastText.length > 70 ? lastText.slice(0, 70) + "…" : lastText}
                                          {" · "}
                                          {actor}
                                          {" · "}
                                          {gunYaz(tk.last.at)}
                                        </span>
                                      )}
                                      {!tk.closed && (
                                        <span>
                                          <b>Sıradaki:</b> {item.owner === user.id ? "sen" : who(item.owner)}
                                          {leaveOf(state, item.owner) && (
                                            <> · {date(leaveOf(state, item.owner)!.to) + " tarihine kadar izinde"}</>
                                          )}
                                        </span>
                                      )}
                                      {!tk.closed && (
                                        <span>
                                          <b>Bekleme:</b> {tk.days === 0 ? "bugün başladı" : <>{tk.days} gün</>}
                                        </span>
                                      )}
                                    </p>
                                    {tk.reason && (
                                      <p className="my-reason">
                                        <b>{tk.reason.label}</b> {tk.reason.text}
                                      </p>
                                    )}
                                  </>
                                );
                              })()}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                )}
                <div className="kpi-grid">
                  <button className="kpi" onClick={() => showList()}>
                    <span className="metric-icon pale">
                      <Lightbulb size={20} />
                    </span>
                    <div>
                      <span>{isEmployee ? "Önerilerim" : "Toplam öneri"}</span>
                      <strong>
                        {isEmployee ? mine.length : say(() => true, arsiv?.toplam || 0)}
                      </strong>
                    </div>
                    <footer>
                      {isEmployee
                        ? "Verdiğin tüm öneriler"
                        : "Yetkin kapsamındaki kayıtlar"}{" "}
                      <ArrowUpRight size={16} />
                    </footer>
                  </button>
                  <button className="kpi" onClick={() => navigate("tasks")}>
                    <span className="metric-icon pale-orange">
                      <Clock size={20} />
                    </span>
                    <div>
                      <span>Beni bekliyor</span>
                      <strong>{myTasks.length}</strong>
                    </div>
                    <footer>
                      İşlem yapman gereken öneriler <ArrowUpRight size={16} />
                    </footer>
                  </button>
                  <button
                    className="kpi"
                    onClick={() => showList("Tamamlandı")}
                  >
                    <span className="metric-icon pale-blue">
                      <CheckCheck size={20} />
                    </span>
                    <div>
                      <span>Tamamlanan</span>
                      <strong>
                        {
                          isEmployee
                            ? mine.filter((p) => p.status === "Tamamlandı").length
                            : say((p) => p.status === "Tamamlandı", arsiv?.durumlar["Tamamlandı"] || 0)
                        }
                      </strong>
                    </div>
                    <footer>
                      Hayata geçen iyileştirmeler <ArrowUpRight size={16} />
                    </footer>
                  </button>
                  <button
                    className="kpi featured"
                    // Raporlar'ı görmeyen çalışan kendi tamamlanan önerilerine gider (kazanç orada).
                    onClick={() => (raporlar ? navigate("reports") : showList("Tamamlandı"))}
                  >
                    <span className="metric-icon">
                      <TrendingUp size={20} />
                    </span>
                    <div>
                      <span>İlk yıl onaylı kazanç</span>
                      <strong>{money(annual)}</strong>
                    </div>
                    <footer>
                      {pendingAnnual > 0
                        ? `Brüt · aylık × 12, yıllık, tek seferlik · ayrıca ${money(pendingAnnual)} onay bekliyor`
                        : "Brüt · aylık × 12, yıllık, tek seferlik"}{" "}
                      <ArrowUpRight size={16} />
                    </footer>
                  </button>
                </div>
                <div
                  className={
                    "work-dashboard " + (isEmployee ? "employee-dashboard" : "")
                  }
                >
                  <section className="panel queue-panel">
                    <div className="section-heading">
                      <div>
                        <span className="section-kicker">SIRADAKİ ADIM</span>
                        <h2>İlerlemeyi bekleyen işler</h2>
                      </div>
                      <button
                        className="text-button"
                        onClick={() =>
                          navigate(queueScope === "mine" ? "tasks" : "list")
                        }
                      >
                        Tümünü gör <ArrowRight size={16} />
                      </button>
                    </div>
                    <div className="queue-controls">
                      <div className="segmented">
                        <button
                          className={
                            !canManage || queueScope === "mine" ? "active" : ""
                          }
                          onClick={() => setQueueScope("mine")}
                        >
                          Benim işlerim <span>{myTasks.length}</span>
                        </button>
                        {canManage && (
                          <button
                            className={queueScope === "team" ? "active" : ""}
                            onClick={() => setQueueScope("team")}
                          >
                            Ekibin işleri <span>{active.length}</span>
                          </button>
                        )}
                      </div>
                      <span className="sort-hint">
                        <Clock size={14} /> En uzun bekleyen önce
                      </span>
                    </div>
                    <div className="work-queue">
                      {(canManage && queueScope === "team" ? active : myTasks)
                        .slice()
                        .sort((a, b) => a.stageAt.localeCompare(b.stageAt))
                        .slice(0, 4)
                        .map((item) => {
                          const step = nextStep(item, user.id, kontrol(item));
                          return (
                            <article className="queue-item" key={item.id}>
                              <div
                                className={
                                  "queue-symbol " +
                                  (item.status.includes("Kazanç")
                                    ? "amber"
                                    : item.status === "Uygulamada"
                                      ? "blue"
                                      : "violet")
                                }
                              >
                                {item.status.includes("Kazanç") ? (
                                  <TrendingUp size={21} />
                                ) : item.status === "Uygulamada" ? (
                                  <ListChecks size={21} />
                                ) : (
                                  <FileText size={21} />
                                )}
                              </div>
                              <div className="queue-content">
                                <div className="queue-meta">
                                  <span>{item.id}</span>
                                  <span>{item.operation}</span>
                                </div>
                                <button
                                  className="queue-title"
                                  onClick={() => openWork(item)}
                                >
                                  {item.title}
                                </button>
                                <div className="queue-step">
                                  <span className="step-caption">
                                    {step.title}
                                  </span>
                                  <span className="quiet-dot">·</span>
                                  <span>{who(kontrol(item)?.owner || item.owner)}</span>
                                </div>
                              </div>
                              <div className="queue-side">
                                <span
                                  className={
                                    "age-label " +
                                    (overdueDays(item) ? "long-wait" : "")
                                  }
                                >
                                  {kontrol(item) ? (
                                    <>{gunYaz(kontrol(item)!.date)} gününden beri</>
                                  ) : (
                                    <StageAge p={item} suffix="gündür bekliyor" />
                                  )}
                                </span>
                                <button
                                  className="queue-cta"
                                  onClick={() => openWork(item)}
                                >
                                  İncele <ArrowRight size={15} />
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      {(canManage && queueScope === "team" ? active : myTasks)
                        .length === 0 && (
                        <div className="empty">
                          <span className="empty-circle">
                            <CheckCheck size={28} />
                          </span>
                          <h3>Bekleyen işin yok</h3>
                          <p>
                            Yeni bir öneri verebilir veya önerilerinin durumunu
                            takip edebilirsin.
                          </p>
                          <button
                            className="secondary"
                            onClick={() => {
                              navigate("list");
                              setListTab("mine");
                            }}
                          >
                            Önerilerime git <ArrowRight size={16} />
                          </button>
                        </div>
                      )}
                    </div>
                  </section>
                  <aside
                    className="dashboard-aside"
                    aria-label="Destek ve öneri kısayolları"
                  >
                    {!isEmployee && (
                      <section className="panel waiting-panel">
                        <div className="section-heading">
                          <div>
                            <span className="section-kicker">
                              BAĞIMLILIKLAR
                            </span>
                            <h2>Hangi birimi bekliyoruz?</h2>
                          </div>
                        </div>
                        {state.units.map((unit, i) => {
                          const count = active.filter((p) =>
                            waiting(p).includes(unit),
                          ).length;
                          return (
                            <button
                              className="waiting-row"
                              key={unit}
                              onClick={() => showList("", unit)}
                            >
                              <span className={"unit-icon unit-" + i}>
                                {unit === "IT" ? (
                                  <Monitor size={20} />
                                ) : unit === "Teknik İşler" ? (
                                  <Settings2 size={20} />
                                ) : (
                                  <Building2 size={20} />
                                )}
                              </span>
                              <div>
                                <b>{unit}</b>
                                <small>
                                  {count
                                    ? count +
                                      " öneri bu birimin desteğini bekliyor"
                                    : "Bekleyen öneri yok"}
                                </small>
                              </div>
                              <strong>{count}</strong>
                              <ChevronRight size={16} />
                            </button>
                          );
                        })}
                        <div className="waiting-total">
                          <span className="live-dot amber" />
                          <b>
                            {active.filter((p) => waiting(p).length).length}{" "}
                            farklı öneri
                          </b>
                          <span>destek bekliyor</span>
                        </div>
                        <p className="waiting-note">
                          Bir öneri birden fazla birimi bekleyebilir.
                        </p>
                      </section>
                    )}
                    <button
                      className="idea-prompt"
                      onClick={() => {
                        setFormStep(1);
                        navigate("new");
                      }}
                    >
                      <span className="idea-orbit">
                        <Lightbulb size={25} />
                      </span>
                      <div>
                        <h3>Bir şey daha iyi olabilir mi?</h3>
                        <p>Gördüğün bir sorunu öneriye dönüştür.</p>
                      </div>
                      <ArrowUpRight size={22} />
                    </button>
                  </aside>
                </div>
                {!isEmployee && (
                  <section className="panel pipeline-panel">
                    <div className="section-heading">
                      <div>
                        <span className="section-kicker">SÜREÇ GÖRÜNÜMÜ</span>
                        <h2>Öneriler hangi aşamada?</h2>
                      </div>
                      <span className="subtle-tag">
                        {active.length} açık öneri
                      </span>
                    </div>
                    <div className="pipeline-grid">
                      {[
                        ...STAGES.slice(0, 7),
                        "Revizyon bekliyor",
                        "Kazanç düzeltmesi bekliyor",
                      ].map((st, i) => {
                        const count = active.filter(
                          (p) => p.status === st,
                        ).length;
                        return (
                          <button key={st} onClick={() => showList(st)}>
                            <span className={"pipeline-dot tone-" + i} />
                            <span>{st}</span>
                            <b>{count}</b>
                            <ChevronRight size={14} />
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}
                <div className="bottom-note">
                  <ShieldCheck size={15} /> Yetkin kapsamındaki kayıtlar
                  gösterilir.{(demo || showcase) && <> Örnek kayıtlar demo verisidir.</>}
                </div>
              </>
            )}
            {(page === "list" || page === "tasks") && (
              <>
                {preOnly && page === "tasks" && riskCard()}
                <div className="page-heading">
                  <div>
                    <span className="eyebrow">FİKİRDEN SONUCA</span>
                    <h1>
                      {page === "tasks" ? "İşlerim" : "Öneriler"}
                      <span className="mint-dot">.</span>
                    </h1>
                    <p>
                      {page === "tasks"
                        ? isPre
                          ? "Değerlendirmeni bekleyen öneriler. En uzun bekleyen en üstte."
                          : preOnly
                            ? "Senden işlem bekleyen işler. En uzun bekleyen en üstte."
                            : "Senden işlem bekleyen öneriler, aksiyonlar ve destek işleri. En uzun bekleyen en üstte."
                        : isPre
                          ? "Kendi önerilerin. Değerlendirdiğin öneriler buradan çıkar; sürecini bölüm sorumlusu yürütür."
                          : preOnly
                          ? "Daha önce işlem yaptığın öneriler ve kendi önerilerin."
                          : "Görebildiğin tüm öneriler: aşama, sorumlu ve bekleyen birimlerle."}
                    </p>
                  </div>
                  {!preOnly && (
                  <div className="buttons">
                    {!isEmployee && (
                      <button
                        className="secondary"
                        disabled={indirilecek}
                        onClick={() => (arsiv && arsivQ !== null ? setIndirilecek(true) : download())}
                      >
                        <Download size={17} /> Excel'e aktar
                      </button>
                    )}
                    <button className="primary" onClick={() => navigate("new")}>
                      <Plus size={18} /> Yeni öneri
                    </button>
                  </div>
                  )}
                </div>
                {!preOnly && (
                <div
                  className="list-counts"
                  role="group"
                  aria-label="Duruma göre hızlı filtre"
                >
                  {(() => {
                    // Sayaçlar sayfanın kendi kayıtlarından hesaplanır: İşlerim'de yalnızca senden bekleyen işler.
                    const base =
                      page === "tasks"
                        ? myTasks
                        : proposals.filter(
                            (p) => !arsivde(p, arsiv?.sinir) && listeSuz({ tab: listTab }, user.id, who)(p),
                          );
                    const eskide = (v: string) =>
                      page === "tasks" || !arsiv || listTab !== "all" ? 0 : v ? arsiv.durumlar[v] || 0 : arsiv.toplam;
                    const chips: [string, string][] =
                      page === "tasks"
                        ? [
                            ["", "Tüm işlerim"],
                            ...[
                              ...STAGES.slice(0, 7),
                              "Revizyon bekliyor",
                              "Kazanç düzeltmesi bekliyor",
                            ]
                              .filter((st) => base.some((p) => p.status === st))
                              .map((st) => [st, st] as [string, string]),
                            ["__late", "Geciken"],
                          ]
                        : ([
                            ["", "Tüm öneriler"],
                            // Her durum bir düğmede: sayıların toplamı "Tüm öneriler"i verir (kör test). Sıra akışın sırasıdır.
                            ...["Revizyon bekliyor", ...STAGES.slice(0, 5), "Kazanç düzeltmesi bekliyor", ...STAGES.slice(5), "Reddedildi", NOT_IMPLEMENTED, "İptal edildi", SAFETY].map((x) => [x, x]),
                            ["__late", "Geciken"],
                          ] as [string, string][]).filter(
                            // Kör test: sıfır sayılı süzgeçler gösterilmez (seçili olan hariç).
                            ([v]) =>
                              !v ||
                              v === statusFilter ||
                              eskide(v) > 0 ||
                              base.some((p) => (v === "__late" ? overdueDays(p) > 0 : p.status === v)),
                          );
                    return chips.map(([v, l]) => (
                      <button
                        key={l}
                        aria-pressed={statusFilter === v}
                        className={statusFilter === v ? "selected" : ""}
                        onClick={() => setStatusFilter(v)}
                      >
                        {l}
                        <strong>
                          {
                            base.filter((p) =>
                              v === "__late"
                                ? overdueDays(p) > 0
                                : !v || p.status === v,
                            ).length + eskide(v)
                          }
                        </strong>
                      </button>
                    ));
                  })()}
                </div>
                )}
                {ownerFilter && (
                  <div className="info-strip filter-chip">
                    Sorumlusu <b>{who(ownerFilter)}</b> olan açık öneriler
                    <button
                      aria-label="Sorumlu filtresini kaldır"
                      onClick={() => setOwnerFilter("")}
                    >
                      <X size={15} />
                    </button>
                  </div>
                )}
                <section className="panel list-panel">
                  <div className="list-toolbar">
                    {page === "tasks" ? (
                      <h2 className="list-title">Senden bekleyenler</h2>
                    ) : (
                      <div
                        className="tabs"
                        role="tablist"
                        aria-label="Öneri kapsamı"
                      >
                        {!preOnly && (
                        <button
                          role="tab"
                          aria-selected={listTab === "all"}
                          className={listTab === "all" ? "active" : ""}
                          onClick={() => setListTab("all")}
                        >
                          Tümü
                        </button>
                        )}
                        <button
                          role="tab"
                          aria-selected={listTab === "mine"}
                          className={listTab === "mine" ? "active" : ""}
                          onClick={() => setListTab("mine")}
                        >
                          Önerilerim
                        </button>
                        {!isEmployee && !isPre && (
                          <button
                            role="tab"
                            aria-selected={listTab === "reviewed"}
                            className={listTab === "reviewed" ? "active" : ""}
                            onClick={() => setListTab("reviewed")}
                          >
                            İşlem yaptıklarım
                          </button>
                        )}
                      </div>
                    )}
                    <div className="buttons">
                      <div className="search">
                        <Search size={17} />
                        <input
                          aria-label="Öneri ara"
                          placeholder="Öneri, numara veya kişi ara…"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </div>
                      {!preOnly && (
                      <>
                      <label className="sort-select">
                        <span className="sr-only">Sırala</span>
                        <select
                          value={sortBy.key + ":" + sortBy.dir}
                          onChange={(e) => {
                            const [key, dir] = e.target.value.split(":");
                            setSortBy({ key, dir: Number(dir) as 1 | -1 });
                          }}
                        >
                          <option value="created:-1">En yeni önce</option>
                          <option value="created:1">En eski önce</option>
                          <option value="wait:-1">En uzun bekleyen önce</option>
                          <option value="status:1">Aşamaya göre</option>
                          {!isEmployee && (
                            <>
                              <option value="owner:1">Sorumluya göre (A–Z)</option>
                              <option value="author:1">Önerene göre (A–Z)</option>
                              <option value="id:1">Numaraya göre</option>
                              <option value="title:1">Başlığa göre (A–Z)</option>
                            </>
                          )}
                        </select>
                      </label>
                      {/* Kör test: çalışan birkaç önerisini görür; departman, müdürlük, sorumlu süzgeçleri ona gereksiz. */}
                      {!isEmployee && (
                      <button
                        className={"secondary " + (filters ? "pressed" : "")}
                        onClick={() => setFilters(!filters)}
                      >
                        <SlidersHorizontal size={17} /> Filtreler
                        {activeFilterCount > 0 && (
                          <span className="filter-count">
                            {activeFilterCount}
                          </span>
                        )}
                      </button>
                      )}
                      </>
                      )}
                    </div>
                  </div>
                  {filters && (
                    <div className="filters">
                      <Field label="Durum">
                        <select
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                        >
                          <option value="">Tüm durumlar</option>
                          <option value="__late">Hedef süreyi aşanlar</option>
                          {(arsiv?.aktarilan || state.proposals.some((p) => p.legacyNo)) && (
                            <option value="__imported">
                              Eski sistemden aktarılanlar
                            </option>
                          )}
                          {[
                            ...STAGES,
                            "Revizyon bekliyor",
                            "Kazanç düzeltmesi bekliyor",
                            "Reddedildi",
                            NOT_IMPLEMENTED,
                            SAFETY,
                            "İptal edildi",
                          ].map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Beklenen birim">
                        <select
                          value={unitFilter}
                          onChange={(e) => setUnitFilter(e.target.value)}
                        >
                          <option value="">Tüm birimler</option>
                          {state.units.map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Bölüm">
                        <select
                          value={opFilter}
                          onChange={(e) => setOpFilter(e.target.value)}
                        >
                          <option value="">Tüm bölümler</option>
                          {state.operations.map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </Field>
                      {(state.settings?.locations || []).length > 0 && (
                        <Field label="Lokasyon">
                          <select
                            value={locFilter}
                            onChange={(e) => setLocFilter(e.target.value)}
                          >
                            <option value="">Tüm lokasyonlar</option>
                            {state.settings!.locations!.map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                          </select>
                        </Field>
                      )}
                      <Field label="İyileştirme alanı">
                        <select
                          value={catFilter}
                          onChange={(e) => setCatFilter(e.target.value)}
                        >
                          <option value="">Tüm alanlar</option>
                          {listOf(state, "categories").map((x) => (
                            <option key={x.id}>{x.name}</option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Önerenin departmanı">
                        <select
                          value={deptFilter}
                          onChange={(e) => setDeptFilter(e.target.value)}
                        >
                          <option value="">Tüm departmanlar</option>
                          {[...new Set([...proposals.map((p) => p.department), ...(arsiv?.departmanlar || [])])].filter(Boolean)
                            .sort((a, b) => a.localeCompare(b, "tr"))
                            .map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                        </select>
                      </Field>
                      <Field label="Önerenin müdürlüğü">
                        <select
                          value={dirFilter}
                          onChange={(e) => setDirFilter(e.target.value)}
                        >
                          <option value="">Tüm müdürlükler</option>
                          {[...new Set([...proposals.map((p) => p.directorate), ...(arsiv?.mudurlukler || [])])].filter(Boolean)
                            .sort((a, b) => a.localeCompare(b, "tr"))
                            .map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                        </select>
                      </Field>
                      <Field label="Öneren">
                        <select
                          value={authorFilter}
                          onChange={(e) => setAuthorFilter(e.target.value)}
                        >
                          <option value="">Tüm kişiler</option>
                          {sortedUsers
                            .filter((x) => onerenler.has(x.id))
                            .map((x) => (
                              <option key={x.id} value={x.id}>
                                {personLabel(x)}
                              </option>
                            ))}
                        </select>
                      </Field>
                      <Field label="Sorumlu (açık işler)">
                        <select
                          value={ownerFilter}
                          onChange={(e) => setOwnerFilter(e.target.value)}
                        >
                          <option value="">Tüm sorumlular</option>
                          {sortedUsers
                            .filter((x) =>
                              proposals.some(
                                (p) =>
                                  p.owner === x.id &&
                                  !CLOSED.includes(p.status),
                              ),
                            )
                            .map((x) => (
                              <option key={x.id} value={x.id}>
                                {personLabel(x)}
                              </option>
                            ))}
                        </select>
                      </Field>
                      <Field label="Gönderim başlangıcı">
                        <input
                          type="date"
                          value={fromFilter}
                          onChange={(e) => setFromFilter(e.target.value)}
                        />
                      </Field>
                      <Field label="Gönderim bitişi">
                        <input
                          type="date"
                          value={toFilter}
                          onChange={(e) => setToFilter(e.target.value)}
                        />
                      </Field>
                      <button
                        className="text-button"
                        onClick={() => {
                          setStatusFilter("");
                          setUnitFilter("");
                          setOpFilter("");
                          setDeptFilter("");
                          setDirFilter("");
                          setAuthorFilter("");
                          setOwnerFilter("");
                          setCatFilter("");
                          setLocFilter("");
                          setFromFilter("");
                          setToFilter("");
                        }}
                      >
                        Filtreleri temizle
                      </button>
                    </div>
                  )}
                  {(statusFilter || unitFilter) && (
                    <div className="applied-filters">
                      {statusFilter && (
                        <span>
                          {statusFilter === "__late"
                            ? "Hedef süreyi aşanlar"
                            : statusFilter === "__imported"
                              ? "Eski sistemden aktarılanlar"
                              : statusFilter}
                          <button
                            aria-label="Durum süzgecini kaldır"
                            onClick={() => setStatusFilter("")}
                          >
                            <X size={13} />
                          </button>
                        </span>
                      )}
                      {unitFilter && (
                        <span>
                          {unitFilter} bekliyor
                          <button onClick={() => setUnitFilter("")}>
                            <X size={13} />
                          </button>
                        </span>
                      )}
                    </div>
                  )}
                  {selected.length > 0 && canManage && (
                    <div className="selection-bar">
                      <b>{selected.length} öneri seçildi</b>
                      {selected.every((id) => {
                        const p = state.proposals.find((x) => x.id === id);
                        return p && !CLOSED.includes(p.status);
                      }) && (
                        <button
                          onClick={() =>
                            open("bulkTransfer", { owner: "", reason: "" })
                          }
                        >
                          Seçili işleri devret <ArrowRight size={16} />
                        </button>
                      )}
                      {admin && statusFilter === "__imported" && (
                        <button
                          className="danger-text"
                          onClick={() =>
                            open("deleteImported", {
                              items: state.proposals.filter((p) =>
                                selected.includes(p.id),
                              ),
                            })
                          }
                        >
                          <Trash2 size={16} /> Seçilenleri sil
                        </button>
                      )}
                      <button onClick={() => setSelected([])}>Vazgeç</button>
                    </div>
                  )}
                  {arsiv && page === "list" && (eskiler.hata || !sirayla || indirilecek) && (
                    <ArsivNotu a={eskiler} toplam={arsiv.toplam} />
                  )}
                  {paged.length > 0 || !eskiler.yukleniyor
                    ? renderTable(paged, true)
                    : sirayla && (
                        <p className="muted arsiv-araniyor" role="status">
                          Eski kayıtlarda aranıyor…
                        </p>
                      )}
                  <div className="table-footer pager">
                    <span>
                      {araniyor ? "Eski kayıtlarda aranıyor…" : listeToplam
                        ? (currentPage - 1) * pageSize +
                          1 +
                          "–" +
                          Math.min(currentPage * pageSize, listeToplam) +
                          " / " +
                          listeToplam +
                          " öneri"
                        : "0 öneri"}
                    </span>
                    <div className="pager-controls">
                      <label>
                        <span className="sr-only">Sayfa başına kayıt</span>
                        <select
                          aria-label="Sayfa başına kayıt"
                          value={pageSize}
                          onChange={(e) => setPageSize(Number(e.target.value))}
                        >
                          {[25, 50, 100].map((n) => (
                            <option key={n} value={n}>
                              {n} / sayfa
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        className="secondary"
                        disabled={currentPage <= 1}
                        onClick={() => {
                          setPageNo(currentPage - 1);
                          window.scrollTo({ top: 0, behavior: "instant" });
                        }}
                      >
                        <ArrowLeft size={15} /> Önceki
                      </button>
                      <span aria-live="polite">
                        Sayfa {currentPage} / {pageCount}
                      </span>
                      <button
                        className="secondary"
                        disabled={currentPage >= pageCount}
                        onClick={() => {
                          setPageNo(currentPage + 1);
                          window.scrollTo({ top: 0, behavior: "instant" });
                        }}
                      >
                        Sonraki <ArrowRight size={15} />
                      </button>
                    </div>
                  </div>
                </section>
                {preOnly && page === "tasks" && showcase && (
                  <DemoGuide role={user.username === "ekip.lideri" ? "lead" : user.role} onNavigate={navigate} />
                )}
              </>
            )}
            {page === "new" && (
              <>
                <div className="page-heading">
                  <div>
                    <div className="welcome-label">YENİ ÖNERİ</div>
                    <h1>İyileştirme seninle başlar.</h1>
                    <p>Üç kısa adımda fikrini paylaş.</p>
                  </div>
                  <button
                    className="secondary"
                    onClick={() => navigate("overview")}
                  >
                    <X size={17} /> Kapat
                  </button>
                </div>
                <div className="new-grid">
                  <form
                    className="panel proposal-form"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (formStep < 3 && !form.urgent) {
                        setFormStep(formStep + 1);
                        return;
                      }
                      const gonderim = gonderimKimligi(form);
                      setForm((f) => ({ ...f, gonderim }));
                      const result = await command(
                        { action: "create", ...form, gonderim: gonderim.k },
                        true,
                        (b) =>
                          b.tekrar
                            ? b.id + " numarasıyla zaten kaydedilmişti; ikinci kez açılmadı."
                            : form.urgent
                            ? b.id + " numaralı acil risk İSG'ye iletildi."
                            : form.onBehalfOf
                            ? `${b.id} numaralı öneri ${who(form.onBehalfOf)} adına gönderildi. ${onDegerlendiren(b.sahip)}`
                            : `${b.id} numaralı önerin gönderildi. ${onDegerlendiren(b.sahip)}`,
                      );
                      if (result) {
                        clearDraft();
                        setForm(initialForm);
                        setFormStep(1);
                        navigate("list");
                        if (result.id) selectDetail(result.id);
                      }
                    }}
                  >
                    <div className="wizard-steps">
                      {["Sorunu anlat", "Çözümünü paylaş", "Kontrol et"].map(
                        (label, i) => (
                          <button
                            type="button"
                            key={label}
                            disabled={i + 1 > formStep}
                            className={
                              formStep === i + 1
                                ? "current"
                                : formStep > i + 1
                                  ? "completed"
                                  : ""
                            }
                            onClick={() => setFormStep(i + 1)}
                          >
                            <span>
                              {formStep > i + 1 ? <Check size={16} /> : i + 1}
                            </span>
                            <b>{label}</b>
                          </button>
                        ),
                      )}
                    </div>
                    <div className="wizard-body">
                      {draftRestored && hasDraft && formStep === 1 && (
                        <div className="draft-note" role="status">
                          <FileText size={17} />
                          <span>Yarım kalan önerin geri yüklendi.</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSilinenTaslak(form);
                              clearDraft();
                              setForm(initialForm);
                            }}
                          >
                            Temizle ve baştan başla
                          </button>
                        </div>
                      )}
                      {silinenTaslak && !hasDraft && formStep === 1 && (
                        <div className="draft-note" role="status">
                          <FileText size={17} />
                          <span>Taslak temizlendi.</span>
                          <button
                            type="button"
                            onClick={() => {
                              setForm(silinenTaslak);
                              setSilinenTaslak(null);
                            }}
                          >
                            Geri al
                          </button>
                        </div>
                      )}
                      {formStep === 1 && (
                        <>
                          <div className="wizard-intro">
                            <span className="form-icon">
                              <Search size={25} />
                            </span>
                            <h2>Neyi iyileştirebiliriz?</h2>
                            <p>
                              Gördüğün sorunu, hiç bilmeyen birine anlatır gibi
                              yaz.
                            </p>
                          </div>
                          {activeCampaigns(state?.settings?.campaigns).length >
                            0 && (
                            <div className="campaign-box">
                              <Megaphone size={20} aria-hidden />
                              <div>
                                {activeCampaigns(
                                  state?.settings?.campaigns,
                                ).map((c) => (
                                  <p key={c.id}>
                                    <b>{c.title}</b> ·{" "}
                                    {/* Tek metin: İngilizcede tarih "until" sözcüğünden sonra gelir ("until 19/12/2026"). */}
                                    {date(c.end) + " tarihine kadar"}
                                    {c.description && <> · {c.description}</>}
                                    {c.reward && <> · Ödül: {c.reward}</>}
                                  </p>
                                ))}
                                <Field label="Kampanyaya katıl">
                                  <select
                                    value={form.campaign || ""}
                                    onChange={(e) => {
                                      const c = activeCampaigns(
                                        state?.settings?.campaigns,
                                      ).find((x) => x.id === e.target.value);
                                      // Kampanyanın doldurduğu alanlar, vazgeçilince kişinin kendi seçimine döner.
                                      const once = kampanyaOncesi.current;
                                      const kendi = form.campaign && once ? once : { category: form.category, operation: form.operation };
                                      kampanyaOncesi.current = c ? kendi : null;
                                      setForm({
                                        ...form,
                                        campaign: e.target.value,
                                        category: c?.category || kendi.category,
                                        operation: c?.operation || kendi.operation,
                                      });
                                    }}
                                  >
                                    <option value="">Kampanya dışı</option>
                                    {activeCampaigns(
                                      state?.settings?.campaigns,
                                    ).map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.title}
                                      </option>
                                    ))}
                                  </select>
                                </Field>
                              </div>
                            </div>
                          )}
                          <label className="toggle-row">
                            <input
                              type="checkbox"
                              checked={!!form.urgent}
                              onChange={(e) =>
                                setForm({ ...form, urgent: e.target.checked })
                              }
                            />
                            <span>
                              <b>Bu acil bir güvenlik riski</b>
                              <small>
                                Öneri sürecini beklemez; hemen İSG sorumlusuna
                                iletilir ve öneri sayılmaz. Çözüm yazman
                                gerekmez. Hayati tehlikede önce amirine haber ver.
                              </small>
                            </span>
                          </label>
                          {!form.anonymous && ekipArkadaslari.length > 0 && (
                            <div className="field" style={{ marginTop: 16 }}>
                              <span>Ekibinden biri adına giriyorsan kimin önerisi?</span>
                              <PersonPicker
                                users={ekipArkadaslari}
                                value={form.onBehalfOf || ""}
                                onChange={(v: string) =>
                                  setForm({
                                    ...form,
                                    onBehalfOf: v,
                                    coAuthors: form.coAuthors.filter(
                                      (x) => x !== v,
                                    ),
                                  })
                                }
                              />
                              <small>
                                Kendi önerinse boş bırak. Öneri ve ödül o
                                kişinin olur; girenin sen olduğun görünür.
                              </small>
                            </div>
                          )}
                          {!form.anonymous && (
                            <div className="field">
                              <span>Öneriyi birlikte verdiğin kişiler</span>
                              <PersonPicker
                                users={sortedUsers}
                                value={form.coAuthors}
                                multiple
                                max={5}
                                exclude={[form.onBehalfOf || user.id]}
                                label="Birlikte öneren"
                                placeholder="Ad yazmaya başla…"
                                onChange={(v: string[]) =>
                                  setForm({ ...form, coAuthors: v })
                                }
                              />
                              <small>
                                En fazla 5 kişi. Onlar da öneriyi ve durumunu
                                görür.
                              </small>
                            </div>
                          )}
                          <Field label="Önerine bir başlık ver *">
                            <input
                              required
                              minLength={MIN_METIN}
                              maxLength={200}
                              placeholder="Örn. Sevkiyatta yanlış etiketlerin önlenmesi"
                              value={form.title}
                              onChange={(e) =>
                                setForm({ ...form, title: e.target.value })
                              }
                            />
                          </Field>
                          <div className="two-col">
                            <Field label="Öneri hangi bölüme? *">
                              <select
                                required
                                value={form.operation}
                                onChange={(e) =>
                                  setForm({
                                    ...form,
                                    operation: e.target.value,
                                  })
                                }
                              >
                                <option value="" disabled>
                                  Bölüm seç
                                </option>
                                {state.operations.map((x) => (
                                  <option key={x}>{x}</option>
                                ))}
                              </select>
                            </Field>
                            {!form.urgent && <Field label="İyileştirme alanı *">
                              <select
                                required
                                value={form.category}
                                onChange={(e) =>
                                  setForm({
                                    ...form,
                                    category: e.target.value,
                                    subcategory: "",
                                  })
                                }
                              >
                                <option value="" disabled>
                                  Alan seç
                                </option>
                                {activeNames(state, "categories").map((x) => (
                                  <option key={x}>{x}</option>
                                ))}
                              </select>
                            </Field>}
                            {!form.urgent && activeSubs(state, form.category).length > 0 && (
                              <Field label="Alt sınıf">
                                <select
                                  value={form.subcategory || ""}
                                  onChange={(e) =>
                                    setForm({
                                      ...form,
                                      subcategory: e.target.value,
                                    })
                                  }
                                >
                                  <option value="">Seçilmedi</option>
                                  {activeSubs(state, form.category).map((x) => (
                                    <option key={x}>{x}</option>
                                  ))}
                                </select>
                              </Field>
                            )}
                          </div>
                          {(state.settings?.locations || []).length > 0 && (
                            <Field
                              label="Lokasyon"
                              hint={
                                admin
                                  ? "İsteğe bağlı. Liste Tanımlar sayfasından yönetilir."
                                  : "İsteğe bağlı. Sorunun yaşandığı yer."
                              }
                            >
                              <select
                                value={form.location}
                                onChange={(e) =>
                                  setForm({ ...form, location: e.target.value })
                                }
                              >
                                <option value="">Belirtilmedi</option>
                                {state.settings!.locations!.map((x) => (
                                  <option key={x}>{x}</option>
                                ))}
                              </select>
                            </Field>
                          )}
                          <Field
                            label="Şu anda ne oluyor? *"
                            hint="Sorun nerede yaşanıyor? Zaman, maliyet veya kalite üzerindeki etkisi ne?"
                          >
                            <textarea
                              required
                              minLength={MIN_METIN}
                              maxLength={6000}
                              rows={5}
                              placeholder="Örn. Etiketler elle kontrol edildiği için bazı yanlışlıklar yükleme sırasında fark ediliyor…"
                              value={form.problem}
                              onChange={(e) =>
                                setForm({ ...form, problem: e.target.value })
                              }
                            />
                          </Field>
                          {/* Aynı fikir varsa çözüm yazılmadan görülsün (kör test, 29 Aralık 2026). */}
                          {!form.urgent && form.title.trim().length >= MIN_METIN && (
                            <SimilarPanel
                              compact
                              draft={{
                                title: form.title,
                                problem: form.problem,
                                solution: "",
                                operation: form.operation,
                                category: form.category,
                              }}
                            />
                          )}
                        </>
                      )}
                      {formStep === 2 && (
                        <>
                          <div className="wizard-intro">
                            <span className="form-icon">
                              <Lightbulb size={25} />
                            </span>
                            <h2>Sence nasıl daha iyi olur?</h2>
                            <p>
                              Değiştirmek istediğin adımı ve beklediğin faydayı
                              anlat.
                            </p>
                          </div>
                          <Field label="Çözüm önerin *">
                            <textarea
                              required
                              minLength={MIN_METIN}
                              maxLength={6000}
                              rows={6}
                              placeholder="Örn. Yüklemeden önce barkod okutularak etiket ile siparişin eşleşmesi kontrol edilsin…"
                              value={form.solution}
                              onChange={(e) =>
                                setForm({ ...form, solution: e.target.value })
                              }
                            />
                          </Field>
                          <Field
                            label="Ne kazanırız?"
                            hint="Zaman, maliyet, kalite veya güvenlik açısından beklediğin fayda. Tahmin yeterli, isteğe bağlı."
                          >
                            <textarea
                              rows={2}
                              maxLength={1000}
                              placeholder="Örn. Vardiya başına yaklaşık 15 dakika kazanç, yanlış yükleme hatasının bitmesi"
                              value={form.expectedBenefit}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  expectedBenefit: e.target.value,
                                })
                              }
                            />
                          </Field>
                          <label className="toggle-row anon-toggle">
                            <input
                              type="checkbox"
                              checked={!!form.alreadyImplemented}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  alreadyImplemented: e.target.checked,
                                })
                              }
                            />
                            <span>
                              <b>Zaten uyguladım (hızlı kaizen)</b>
                              <small>
                                İyileştirmeyi kendin hayata geçirdiysen işaretle.
                                Bölüm sorumlusu yerinde görürse aksiyon planlama
                                ve uygulama aşamaları atlanır; kazanç girişi,
                                müdür onayı ve puanlama yine yapılır.
                              </small>
                            </span>
                          </label>
                          <label className="toggle-row anon-toggle">
                            <input
                              type="checkbox"
                              checked={!!form.anonymous}
                              disabled={!form.anonymous && !!(form.onBehalfOf || form.coAuthors.length)}
                              onChange={(e) =>
                                setForm({ ...form, anonymous: e.target.checked })
                              }
                            />
                            <span>
                              <b>Adımı göstermeden gönder (anonim öneri)</b>
                              {!!(form.onBehalfOf || form.coAuthors.length) && (
                                <small>
                                  İlk adımda başka bir kişi seçtin; anonim göndermek için önce o seçimi kaldır.
                                </small>
                              )}
                              <small>
                                Değerlendiriciler ve yöneticiler adını ve
                                departmanını görmez. Sen önerini
                                takip edersin, bildirim sana gelir. Revizyon
                                istenirse yine sen düzenlersin. Ödül hak edersen
                                adın yalnızca ödeme için ödül sorumlusuna (İK)
                                görünür. Küçük ekipte kimin yazdığı içerikten
                                tahmin edilebilir; yalnız iş yerini değil seni
                                tanıtacak ayrıntıları yazma.
                              </small>
                            </span>
                          </label>
                          <div className="upload">
                            <span className="upload-icon">
                              <Paperclip size={23} />
                            </span>
                            <div>
                              <b>Mevcut durumun fotoğrafı veya belge</b>
                              <small>
                                İsteğe bağlı · Fotoğraf veya PDF · En fazla 3
                                dosya
                                <br />
                                Fotoğraflar "önce" görseli olur; uygulama
                                sonrası "sonra" fotoğrafı detaydan eklenir · PDF
                                en fazla 500 KB
                              </small>
                              {showcase && (
                                <small className="showcase-warn" role="note">
                                  Bu demo alanı sana özel: yazdıkların ve eklediğin dosyalar diğer ziyaretçilere görünmez, her gece silinir. Yine de gerçek kişi, iş yeri ya da belge fotoğrafı ekleme.
                                </small>
                              )}
                            </div>
                            <label className="secondary">
                              {form.attachments.length >= 3
                                ? "Sınıra ulaşıldı"
                                : "Fotoğraf çek / dosya seç"}
                              <input
                                type="file"
                                multiple
                                disabled={form.attachments.length >= 3}
                                accept="image/png,image/jpeg,image/webp,image/heic,image/heif,application/pdf"
                                onChange={async (e) => {
                                  await attachments(e.target.files);
                                  e.target.value = "";
                                }}
                                hidden
                              />
                            </label>
                          </div>
                          {form.attachments.map((a, i) => (
                            <div className="attachment" key={i}>
                              <FileText size={17} />
                              {a.name}
                              <button
                                type="button"
                                aria-label={a.name + " dosyasını kaldır"}
                                onClick={() =>
                                  setForm({
                                    ...form,
                                    attachments: form.attachments.filter(
                                      (_, j) => i !== j,
                                    ),
                                  })
                                }
                              >
                                <X size={17} />
                              </button>
                            </div>
                          ))}
                        </>
                      )}
                      {formStep === 3 && (
                        <>
                          <div className="wizard-intro">
                            <span className="form-icon">
                              <CheckCheck size={25} />
                            </span>
                            <h2>Göndermeye hazır mı?</h2>
                            <p>
                              Önerin aşağıdaki bilgilerle ön değerlendirmeye
                              gidecek.
                            </p>
                          </div>
                          <div className="review-card">
                            <div className="review-tags">
                              <span>{form.operation}</span>
                              <span>
                                {form.category}
                                {form.subcategory
                                  ? " › " + form.subcategory
                                  : ""}
                              </span>
                            </div>
                            <h3>{form.title}</h3>
                            <h4>Mevcut durum</h4>
                            <p>{form.problem}</p>
                            <h4>Çözüm önerisi</h4>
                            <p>{form.solution}</p>
                            {form.expectedBenefit && (
                              <>
                                <h4>Beklenen fayda</h4>
                                <p>{form.expectedBenefit}</p>
                              </>
                            )}
                            {(form.location ||
                              form.coAuthors.length > 0 ||
                              form.onBehalfOf ||
                              form.anonymous ||
                              form.alreadyImplemented) && (
                              <p className="review-extra">
                                {[
                                  form.onBehalfOf &&
                                    "Öneren: " + who(form.onBehalfOf),
                                  form.alreadyImplemented &&
                                    "Zaten uyguladım: bölüm sorumlusu yerinde doğrulayacak",
                                  form.anonymous &&
                                    "Anonim: adın değerlendiricilerden gizlenecek",
                                  form.location && "Lokasyon: " + form.location,
                                  form.coAuthors.length > 0 &&
                                    "Birlikte: " +
                                      form.coAuthors.map(who).join(", "),
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            )}
                            {form.attachments.length > 0 && (
                              <div className="review-attachment">
                                <Paperclip size={16} />
                                {form.attachments.length} dosya eklendi
                              </div>
                            )}
                          </div>
                          <div className="routing-preview">
                            <Avatar
                              name={who(
                                state.matrix.find(
                                  (r) => r.operation === form.operation,
                                )?.pre || "",
                              )}
                              small
                            />
                            <div>
                              <small>
                                Ön değerlendirme için gönderilecek kişi
                              </small>
                              <b>
                                {who(
                                  state.matrix.find(
                                    (r) => r.operation === form.operation,
                                  )?.pre || "",
                                )}
                              </b>
                              {[user.id, form.onBehalfOf, ...form.coAuthors].includes(
                                state.matrix.find(
                                  (r) => r.operation === form.operation,
                                )?.pre || "",
                              ) && (
                                <small>
                                  Öneren kişi olduğu için karar üst sorumluya
                                  geçer.
                                </small>
                              )}
                            </div>
                            <ArrowRight size={18} />
                          </div>
                          <SimilarPanel
                            compact
                            draft={{
                              title: form.title,
                              problem: form.problem,
                              solution: form.solution,
                              operation: form.operation,
                              category: form.category,
                            }}
                          />
                        </>
                      )}
                    </div>
                    {error && !modal && (
                      <div className="error form-error" role="alert">
                        <AlertCircle size={18} />
                        {error}
                      </div>
                    )}
                    <div className="form-footer">
                      <div>
                        {formStep > 1 ? (
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => setFormStep(formStep - 1)}
                          >
                            <ArrowLeft size={17} /> Geri
                          </button>
                        ) : (
                          <span className="required-note">* Zorunlu alan</span>
                        )}
                      </div>
                      <button disabled={busy} className="primary">
                        {busy ? (
                          <LoaderCircle size={18} className="spin" />
                        ) : form.urgent ? (
                          <>
                            İSG'ye ilet <Send size={18} />
                          </>
                        ) : formStep < 3 ? (
                          <>
                            Devam et <ArrowRight size={18} />
                          </>
                        ) : (
                          <>
                            Öneriyi gönder <Send size={18} />
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                  <aside
                    className="new-aside"
                    aria-label="Öneri yazma ipuçları"
                  >
                    <div className="new-help">
                      <span className="section-kicker">İYİ BİR ÖNERİ İÇİN</span>
                      <h3>
                        {formStep === 1
                          ? "Somut bir sorunla başla."
                          : formStep === 2
                            ? "Küçük bir değişiklik yeterli."
                            : "Fikrinin yolculuğu başlıyor."}
                      </h3>
                      <p>
                        {formStep === 1
                          ? "“İşler yavaş” yerine hangi adımda, ne kadar zaman kaybedildiğini anlatmak değerlendirmeyi kolaylaştırır."
                          : formStep === 2
                            ? "Çözümünün teknik ayrıntılarını bilmen gerekmiyor. Neyi değiştirmek istediğini netleştirmen yeterli."
                            : "Gönderdikten sonra önerinin kimde olduğunu ve hangi aşamada bulunduğunu Önerilerim ekranından görebilirsin."}
                      </p>
                      <div className="help-example">
                        <Lightbulb size={21} />
                        <span>
                          {formStep === 1
                            ? "Tekrarlanan bir hata, gereksiz bir yürüyüş veya zor bir kontrol adımı."
                            : formStep === 2
                              ? "Bir fotoğraf, mevcut durumu açıklamayı kolaylaştırabilir."
                              : "Her karar ve yönlendirme önerinin geçmişinde görünür."}
                        </span>
                      </div>
                    </div>
                    <div className="identity-note">
                      <Avatar name={user.name} />
                      <div>
                        <b>{user.name}</b>
                        <small>{user.department}</small>
                      </div>
                      <ShieldCheck size={18} />
                    </div>
                  </aside>
                </div>
              </>
            )}
            {page === "matrix" && admin && (
              <>
                <div className="page-heading">
                  <div>
                    <span className="eyebrow">DOĞRU İŞ, DOĞRU KİŞİ</span>
                    <h1>
                      Atama matrisi<span className="mint-dot">.</span>
                    </h1>
                    <p>
                      Aşamaların sorumlularını belirle. Değişiklikte mevcut
                      işleri aynı adımda devret.
                    </p>
                  </div>
                  <button
                    className="primary"
                    onClick={() => open("operation", { operation: "" })}
                  >
                    <Plus size={18} /> Bölüm ekle
                  </button>
                </div>
                <div className="info-strip">
                  <ShieldCheck size={20} />
                  <div>
                    <b>Kazanç onayı otomatik yönlenir.</b>
                    <span>
                      Önce bölüm değerlendirmesini kabul eden kişi, sonra onun müdürü onaylar.
                    </span>
                  </div>
                </div>
                <section className="panel">
                  <div
                    className="table-scroll"
                    tabIndex={0}
                    role="region"
                    aria-label="Tablo"
                  >
                    <table className="kart-tablo">
                      <thead>
                        <tr>
                          <th>Bölüm</th>
                          <th>Bağlı müdürlük</th>
                          <th>Ön değerlendirme</th>
                          <th>Bölüm sorumlusu</th>
                          <th>Kazanç girişi</th>
                          <th>Puanlama</th>
                          <th>
                            <span className="sr-only">İşlem</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {state.matrix.map((r) => (
                          <tr
                            key={r.operation}
                            className="tiklanir"
                            onClick={(e) => {
                              if (!(e.target as HTMLElement).closest("button")) open("matrix", { ...r, transfer: true });
                            }}
                          >
                            <td>
                              <b>{r.operation}</b>
                              {eksikGorev(r) && <span className="subtle-tag red">Sorumlu bekliyor</span>}
                            </td>
                            <td data-baslik="Bağlı müdürlük">
                              {r.directorate || (
                                <span className="muted">
                                  {users.find((u) => u.id === r.operationOwner)
                                    ?.directorate || "—"}{" "}
                                  (otomatik)
                                </span>
                              )}
                            </td>
                            {["pre", "operationOwner", "gain", "score"].map(
                              (k) => (
                                <td
                                  key={k}
                                  data-baslik={MATRIS_BASLIK[k]}
                                  className={
                                    inactiveIds.includes(r[k]) ? "overdue" : ""
                                  }
                                >
                                  {r[k] ? who(r[k]) : <span className="overdue">Atanmadı</span>}
                                  {inactiveIds.includes(r[k]) && (
                                    <small className="cell-sub">
                                      Pasif · yeni işler müdürüne gider
                                    </small>
                                  )}
                                </td>
                              ),
                            )}
                            <td className="islem">
                              <button
                                className="text-button"
                                onClick={() =>
                                  open("matrix", { ...r, transfer: true })
                                }
                              >
                                Düzenle <ArrowUpRight size={15} />
                              </button>
                              {state.operations.length > 1 && (
                                <button
                                  className="text-button"
                                  onClick={() =>
                                    open("mergeOperation", {
                                      from: r.operation,
                                      to: "",
                                    })
                                  }
                                >
                                  Birleştir / kapat
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
                <section className="panel audit-panel">
                  <h2>Yönetim işlem geçmişi</h2>
                  {state.audit.length ? (
                    state.audit.slice(0, 10).map((a, i) => (
                      <div className="audit-row" key={i}>
                        <GitBranch size={16} />
                        <span>
                          {a.text}
                          <small>
                            {who(a.actor)} · {date(a.at)}
                          </small>
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="muted">Henüz bir değişiklik yapılmadı.</p>
                  )}
                </section>
              </>
            )}
            {page === "users" && admin && (
              <>
                <div className="page-heading">
                  <div>
                    <span className="eyebrow">EKİP VE YETKİLER</span>
                    <h1>
                      Kullanıcı yönetimi<span className="mint-dot">.</span>
                    </h1>
                    <p>
                      Organizasyon, kullanıcı rolleri ve yönetici ilişkileri.
                    </p>
                  </div>
                  <div className="heading-actions">
                    <button
                      className="primary"
                      onClick={() =>
                        open("user", {
                          username: "",
                          name: "",
                          department: "",
                          directorate: "",
                          role: "employee",
                          manager: "",
                          active: true,
                        })
                      }
                    >
                      <Plus size={18} /> Kullanıcı ekle
                    </button>
                    <button
                      className="secondary"
                      disabled={!!showcase}
                      onClick={() => setImportOpen(true)}
                    >
                      <Upload size={17} /> Excel'den yükle
                    </button>
                    {showcase && <small className="muted">Canlı demoda yükleme kapalı.</small>}
                  </div>
                </div>
                {importOpen && (
                  <UserImport
                    onClose={() => setImportOpen(false)}
                    onDone={() => refresh()}
                    alert={alert}
                    users={users}
                  />
                )}
                <div className="info-strip">
                  <ShieldCheck size={20} />
                  <div>
                    <b>İlk girişte şifre değişikliği zorunludur.</b>
                    <span>
                      Yeni hesaba tek kullanımlık geçici şifre verilir ve
                      yalnız bir kez gösterilir. Şifresini unutan kişiye
                      “Şifre sıfırla” ile yenisi verilir.
                    </span>
                  </div>
                </div>
                {strandedUsers.length > 0 && (
                  <div className="warning stranded">
                    <AlertCircle size={18} />
                    <span>
                      <b>
                        {strandedUsers.length} pasif kullanıcının üzerinde açık
                        iş var.
                      </b>{" "}
                      Bu işler kimse tarafından ilerletilemez; “İşleri devret”
                      ile aktif bir kişiye aktarın.
                    </span>
                  </div>
                )}
                {kendiYoneticisi.length > 0 && (
                  <div className="warning stranded kendi-yoneticisi">
                    <AlertCircle size={18} />
                    <span>
                      <b>{kendiYoneticisi.length} kişi kendi kendisinin yöneticisi görünüyor.</b>{" "}
                      Düzenle'den başka bir yönetici seçin. O zamana kadar değerlendirdiği önerilerde kazancın ikinci onayı başka bir yetkiliye gider.{" "}
                      {kendiYoneticisi.slice(0, 20).map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          className="text-button"
                          onClick={() => {
                            setKisiSekmesi("kisiler");
                            setUserSearch(u.name);
                          }}
                        >
                          {u.name}
                        </button>
                      ))}
                    </span>
                  </div>
                )}
                <div className="segmented" role="tablist" aria-label="Kullanıcılar ekranı">
                  <button role="tab" aria-selected={kisiSekmesi === "kisiler"} className={kisiSekmesi === "kisiler" ? "active" : ""} onClick={() => setKisiSekmesi("kisiler")}>
                    Kişiler
                  </button>
                  <button
                    role="tab"
                    aria-selected={kisiSekmesi === "devirler"}
                    className={kisiSekmesi === "devirler" ? "active" : ""}
                    onClick={() => {
                      setDevirKisi("");
                      setKisiSekmesi("devirler");
                    }}
                  >
                    Devir geçmişi
                  </button>
                </div>
                {kisiSekmesi === "kisiler" && (() => {
                  const bulunan = sortedUsers.filter(
                    (u) =>
                      !userSearch ||
                      aramaKatla([u.name, u.username, u.department, u.directorate, ROLES[u.role]].join(" ")).includes(aramaKatla(userSearch)),
                  );
                  return (<>
                <div className="users-toolbar">
                  <div className="search">
                    <Search size={17} />
                    <input
                      aria-label="Kullanıcı ara"
                      placeholder="Ad, kullanıcı adı, departman veya rol ara…"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                    />
                  </div>
                  <span className="muted" role="status">
                    {userSearch ? bulunan.length + " / " + users.length + " kullanıcı" : users.length + " kullanıcı"}
                  </span>
                </div>
                <section className="panel">
                  <div
                    className="table-scroll"
                    tabIndex={0}
                    role="region"
                    aria-label="Tablo"
                  >
                    <table className="kart-tablo">
                      <thead>
                        <tr>
                          <th>Kullanıcı</th>
                          <th>Departman / müdürlük</th>
                          <th>Rol</th>
                          <th>Yöneticisi</th>
                          <th>Açık iş</th>
                          <th>Hesap</th>
                          <th>
                            <span className="sr-only">İşlem</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {bulunan
                          .map((u) => {
                            const w = workload(u.id);
                            const total = w.proposals + w.actions + w.matrix;
                            return (
                              <tr
                                key={u.id}
                                className={
                                  !u.active && total ? "row-warning" : ""
                                }
                              >
                                <td>
                                  <div className="person">
                                    <Avatar name={u.name} small />
                                    <span>
                                      <b>{u.name}</b>
                                      <small>{u.username}</small>
                                    </span>
                                  </div>
                                </td>
                                <td data-baslik="Departman / müdürlük">
                                  {u.department}
                                  <small>{u.directorate}</small>
                                </td>
                                <td data-baslik="Rol">{ROLES[u.role]}</td>
                                <td data-baslik="Yöneticisi">{who(u.manager)}</td>
                                <td data-baslik="Açık iş">
                                  {total ? (
                                    <>
                                      <b className={!u.active ? "overdue" : ""}>
                                        {w.proposals} öneri
                                      </b>
                                      <small className="cell-sub">
                                        {w.actions} aksiyon
                                        {w.matrix
                                          ? " · " + w.matrix + " matris görevi"
                                          : ""}
                                      </small>
                                    </>
                                  ) : (
                                    <span className="muted">—</span>
                                  )}
                                </td>
                                <td data-baslik="Hesap">
                                  <span
                                    className={
                                      "subtle-tag " + (!u.active ? "red" : "")
                                    }
                                  >
                                    {u.active
                                      ? u.mustChange
                                        ? "İlk giriş bekliyor"
                                        : "Aktif"
                                      : "Pasif"}
                                  </span>
                                </td>
                                <td className="islem">
                                  <button
                                    className="text-button"
                                    onClick={() =>
                                      open("user", {
                                        ...u,
                                        userId: u.id,
                                        active: !!u.active,
                                        // Formun açıldığı andaki kayıt: sunucu yalnız değişen alanı yazar.
                                        gorulen: u,
                                      })
                                    }
                                  >
                                    Düzenle
                                  </button>
                                  {u.active && u.id !== user.id && (
                                    <button
                                      className="text-button"
                                      onClick={() =>
                                        open("resetPass", {
                                          userId: u.id,
                                          name: u.name,
                                        })
                                      }
                                    >
                                      Şifre sıfırla
                                    </button>
                                  )}
                                  {!!u.active && (
                                    <button
                                      className="text-button"
                                      onClick={() =>
                                        open("leave", {
                                          userId: u.id,
                                          from:
                                            state.settings?.leaves?.[u.id]
                                              ?.from || "",
                                          to:
                                            state.settings?.leaves?.[u.id]
                                              ?.to || "",
                                        })
                                      }
                                    >
                                      İzin
                                    </button>
                                  )}
                                  {total > 0 && (
                                    <button
                                      className="text-button"
                                      onClick={() =>
                                        open("reassign", {
                                          from: u.id,
                                          to: "",
                                          reason: "",
                                        })
                                      }
                                    >
                                      İşleri devret
                                    </button>
                                  )}
                                  {devirli.has(u.id) && (
                                    <button
                                      className="text-button"
                                      onClick={() => {
                                        setDevirKisi(u.id);
                                        setKisiSekmesi("devirler");
                                      }}
                                    >
                                      Devirleri
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </section>
                </>);
                })()}
                {kisiSekmesi === "devirler" && <section
                  className="panel transfer-panel"
                  aria-labelledby="transfer-title"
                >
                  <div className="section-heading">
                    <div>
                      <h2 id="transfer-title">Devir geçmişi</h2>
                      <p>
                        Kullanıcı devirleri, tekli/toplu devirler,
                        yönlendirmeler ve matris değişikliğiyle yapılan
                        devirler. Geri alındığında, devirden sonra başkası
                        tarafından değiştirilmiş kayıtlar korunur.
                      </p>
                    </div>
                  </div>
                  {(() => {
                    // Toplu devirler (aynı batch) tek satırda gösterilir.
                    const groups: { key: string; items: any[] }[] = [];
                    for (const t of state.transfers || []) {
                      if (devirKisi && ![t.from, t.to, ...t.changes.flatMap((c: any) => [c.prev, c.next])].includes(devirKisi)) continue;
                      const key = t.batch || t.id;
                      const g = groups.find((x) => x.key === key);
                      if (g) g.items.push(t);
                      else groups.push({ key, items: [t] });
                    }
                    const suzgec = devirKisi && (
                      <div className="info-strip filter-chip">
                        Yalnız <b>{who(devirKisi)}</b> ile ilgili devirler
                        <button aria-label="Kişi filtresini kaldır" onClick={() => setDevirKisi("")}>
                          <X size={15} />
                        </button>
                      </div>
                    );
                    if (!groups.length)
                      return (
                        <>
                          {suzgec}
                          <p className="muted">Henüz devir yapılmadı.</p>
                        </>
                      );
                    const kinds: Record<string, string> = {
                      user: "Kullanıcı devri",
                      proposal: "Öneri devri / yönlendirme",
                      bulk: "Toplu devir",
                      matrix: "Matris değişikliği",
                    };
                    return (<>
                      {suzgec}
                      <div
                        className="table-scroll"
                        tabIndex={0}
                        role="region"
                        aria-label="Devir geçmişi tablosu"
                      >
                        <table className="mini-table">
                          <thead>
                            <tr>
                              <th>Tarih</th>
                              <th>Tür</th>
                              <th>Kimden → kime</th>
                              <th>Kapsam</th>
                              <th>Gerekçe</th>
                              <th>Durum</th>
                            </tr>
                          </thead>
                          <tbody>
                            {groups.slice(0, 30).map(({ key, items }) => {
                              const t = items[0];
                              const changes = items.flatMap((x) => x.changes);
                              const count = (type: string) =>
                                changes.filter((c: any) => c.type === type)
                                  .length;
                              const undone = items.every((x) => x.undone);
                              return (
                                <tr key={key}>
                                  <td>
                                    {anYaz(t.at)}
                                  </td>
                                  <td>
                                    {t.merge ? "Bölüm birleştirme" : kinds[t.kind] || t.kind}
                                    <small className="cell-sub">
                                      Yapan: {who(t.actor)}
                                    </small>
                                  </td>
                                  <td>
                                    {t.kind === "bulk"
                                      ? [
                                          ...new Set(
                                            items.map((x) => who(x.from)),
                                          ),
                                        ].join(", ") +
                                        " → " +
                                        who(t.to)
                                      : t.kind === "matrix"
                                        ? t.merge
                                          ? t.merge.from + " → " + t.merge.to
                                          : "Yeni matris sorumluları"
                                        : who(t.from) + " → " + who(t.to)}
                                  </td>
                                  <td>
                                    {[
                                      count("owner") &&
                                        count("owner") + " öneri",
                                      count("action") &&
                                        count("action") + " aksiyon",
                                      count("matrix") &&
                                        count("matrix") + " matris görevi",
                                    ]
                                      .filter(Boolean)
                                      .join(", ")}
                                  </td>
                                  <td>{t.reason}</td>
                                  <td>
                                    {undone ? (
                                      <span className="subtle-tag">
                                        Geri alındı
                                        {items.reduce(
                                          (a, x) =>
                                            a + (x.undone?.skipped || 0),
                                          0,
                                        ) > 0 &&
                                          " · " +
                                            items.reduce(
                                              (a, x) =>
                                                a + (x.undone?.skipped || 0),
                                              0,
                                            ) +
                                            " atlandı"}
                                      </span>
                                    ) : (
                                      <button
                                        className="text-button"
                                        onClick={() =>
                                          open(
                                            "undoTransfer",
                                            t.batch
                                              ? { batch: t.batch }
                                              : { transferId: t.id },
                                          )
                                        }
                                      >
                                        Geri al
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>);
                  })()}
                </section>}
              </>
            )}
            {arsiv && ["definitions", "dashboard", "reports"].includes(page) && (
              <ArsivNotu a={eskiler} toplam={arsiv.toplam} />
            )}
            {page === "definitions" && admin && (
              <DefinitionsPage
                state={state}
                users={users}
                busy={busy}
                who={who}
                command={command}
                openModal={open}
                orgName={orgName}
                alert={alert}
                edition={edition}
                refresh={refresh}
                go={navigate}
              />
            )}
            {page === "rewards" && (admin || user.role === "reward") && (
              <RewardsPage
                rewards={state.rewards || []}
                eskiler={arsiv?.oduller}
                getir={async (durum, son, adet) => {
                  const r = await apiIstek(
                    "/api/arsiv?" + new URLSearchParams({ odul: durum, adet: String(adet), ...(son ? { son: son.created + "|" + son.id } : {}) }),
                    { cache: "no-store" },
                  );
                  const b: any = await r.json();
                  if (!r.ok) throw Error(b.error);
                  return b;
                }}
                proposals={state.proposals}
                users={users}
                busy={busy}
                command={command}
                onOpen={selectDetail}
              />
            )}
            {page === "recognition" && (
              <RecognitionPage onOpen={selectDetail} admin={admin} />
            )}
            {page === "dashboard" && canManage && (
              <DashboardPage
                proposals={proposals}
                users={users}
                operations={state.operations}
                disabled={state.settings?.disabledReports || []}
                org={state.settings?.org}
                admin={admin}
                viewer={user}
                onDonem={setPanoBas}
                eskiBirim={arsiv?.mudurlukler}
                onOpenProposal={selectDetail}
                onOpenOwner={(id) => {
                  navigate("list");
                  setOwnerFilter(id);
                }}
                onManage={() =>
                  open("reports", {
                    disabledReports: state.settings?.disabledReports || [],
                  })
                }
              />
            )}
            {page === "reports" && state && user && raporlar && (
              <ReportsPage
                state={state} users={users} proposals={proposals} filtered={filtered} user={user} who={who}
                draft={draft} setDraft={setDraft} download={download}
                fromFilter={fromFilter} setFromFilter={setFromFilter} toFilter={toFilter} setToFilter={setToFilter}
                dirFilter={dirFilter} setDirFilter={setDirFilter} deptFilter={deptFilter} setDeptFilter={setDeptFilter}
                authorFilter={authorFilter} setAuthorFilter={setAuthorFilter}
              />
            )}
          </div>
        )}
      </main>
      <nav
        inert={!!detail || !!modal}
        className="mobile-bottom-nav"
        aria-label="Mobil menü"
      >
        {!preOnly && (
        <button
          className={page === "overview" ? "active" : ""}
          onClick={() => menudenGit("overview")}
        >
          <LayoutDashboard size={21} />
          <span>Ana sayfa</span>
        </button>
        )}
        <button
          className={page === "tasks" ? "active" : ""}
          onClick={() => menudenGit("tasks")}
        >
          <ListChecks size={21} />
          <span>İşlerim</span>
          {myTasks.length > 0 && <i>{myTasks.length}</i>}
        </button>
        <button className="mobile-create" onClick={() => menudenGit("new")}>
          <span>
            <Plus size={23} />
          </span>
          <b>Öneri ver</b>
        </button>
        <button
          className={page === "list" ? "active" : ""}
          onClick={() => menudenGit("list")}
        >
          <Lightbulb size={21} />
          <span>Öneriler</span>
        </button>
      </nav>
      {ayrintiEksik && (
        <div className="drawer-backdrop" onClick={() => setDetail(null)}>
          <section role="dialog" aria-modal="true" aria-label="Öneri açılıyor" className="drawer">
            <header className="drawer-header">
              <span className="eyebrow">{detail}</span>
              <button className="icon-button" aria-label="Detayı kapat" onClick={() => setDetail(null)}>
                <X />
              </button>
            </header>
            <div className="drawer-title">
              {p && <Badge status={p.status} />}
              <h2>{p?.title || detail}</h2>
              <p className="muted" role="status">
                Kaydın ayrıntısı yükleniyor…
              </p>
            </div>
          </section>
        </div>
      )}
      {p && !ayrintiEksik && (
        <div className="drawer-backdrop" onClick={() => setDetail(null)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
            className="drawer"
            key={p.id}
            onClick={(e) => e.stopPropagation()}
          >
            <header className="drawer-header">
              {detailStack.length > 1 ? (
                <button
                  className="text-button"
                  onClick={() => history.back()}
                >
                  <ArrowLeft size={16} /> {detailStack.at(-2)}
                </button>
              ) : (
                <span className="eyebrow">{p.id}</span>
              )}
              <button
                className="icon-button"
                aria-label="Detayı kapat"
                onClick={() => setDetail(null)}
              >
                <X />
              </button>
            </header>
            <div className="drawer-title">
              <Badge status={p.status} />
              {detailStack.length > 1 && (
                <span className="eyebrow">{p.id}</span>
              )}
              <h2 id="drawer-title">{p.title}</h2>
              <div className="detail-person">
                <Avatar name={who(p.author)} small />
                <span>
                  {who(p.author)}
                  {p.department && <> · {p.department}</>}
                </span>
              </div>
            </div>
            {(!CLOSED.includes(p.status) || kontrol(p)) && (
              <div className="next-action-banner">
                <span className="next-action-icon">
                  <ArrowRight size={21} />
                </span>
                <div>
                  <small>SIRADAKİ ADIM</small>
                  <b>{nextStep(p, user.id, kontrol(p)).title}</b>
                </div>
                <span className="next-action-owner">
                  {(kontrol(p)?.owner || p.owner) === user.id
                    ? "Senden bekleniyor"
                    : who(kontrol(p)?.owner || p.owner)}
                </span>
              </div>
            )}
            <div className="detail-owner">
              <span>
                <UserRound size={17} /> Sorumlu{" "}
                <b>{p.owner || CLOSED.includes(p.status) || p.status === SAFETY ? who(p.owner) : "Bekleniyor (bölüme atanmadı)"}</b>
              </span>
              <span>
                <Clock size={16} /> <StageAge p={p} />
                {!CLOSED.includes(p.status) && STAGE_TARGET_DAYS[p.status] && (
                  <small className="target-note">
                    Hedef: {STAGE_TARGET_DAYS[p.status]} {dayUnit()}
                  </small>
                )}
              </span>
            </div>
            <div className="detail-tabs">
              {[
                ["summary", "Özet"],
                ["actions", "Aksiyonlar"],
                ["support", "Destek"],
                ["gain", "Kazanç"],
                ["history", "Geçmiş"],
              ]
                // Ön değerlendiricinin işi öneriyi okuyup karar vermektir; sonraki aşamaların sekmeleri ona iş düşerse görünür.
                // İSG'ye iletilen bildirimde aksiyon, destek ve kazanç adımı yoktur.
                .filter(([id]) => p.status !== SAFETY || ["summary", "history"].includes(id))
                .filter(
                  ([id]) =>
                    !preOnly ||
                    ["summary", "history", detailTab].includes(id) ||
                    p.author === user.id ||
                    (p.owner === user.id && p.status !== STAGES[0]) ||
                    (id === "actions" &&
                      p.actions.some((a) => a.owner === user.id)) ||
                    (id === "support" &&
                      p.support.some((a) => a.owner === user.id)),
                )
                .map(([id, l]) => (
                <button
                  className={detailTab === id ? "active" : ""}
                  key={id}
                  onClick={() => setDetailTab(id)}
                >
                  {l}
                  {id === "support" && waiting(p).length > 0 && (
                    <small>{waiting(p).length}</small>
                  )}
                </button>
              ))}
            </div>
            <div
              className="drawer-body"
              tabIndex={0}
              aria-label="Öneri ayrıntıları"
            >
              {error && !modal && <div className="error">{error}</div>}
              {detailTab === "summary" && (
                <>
                  {/* Benzerler en üstte: pencerenin altında kalınca görülmeden karar veriliyordu (kör test, 28 Aralık 2026). */}
                  {[STAGES[0], STAGES[1]].includes(p.status) &&
                    (p.author !== user.id || admin) && (
                      <SimilarPanel
                        id={p.id}
                        onOpen={(id) => selectDetail(id)}
                        onDuplicate={
                          p.owner === user.id || admin || manager
                            ? (x) =>
                                open("duplicate", {
                                  of: x.id,
                                  ofTitle: x.title,
                                  reason: "",
                                })
                            : undefined
                        }
                      />
                    )}
                  {(p.coAuthors || []).includes(user.id) && !CLOSED.includes(p.status) && (
                      <div className="info-strip co-author-ask" role="note">
                        <ShieldCheck size={20} />
                        <div>
                          <b>Ortak öneren olarak eklendin</b>
                          <span>{"Ekleyen: " + who(p.enteredBy || p.author)}</span>
                          <span>Onay gerekmez. Yer almadıysan kendini çıkar; ödül paylaşımından da çıkarsın.</span>
                          <div className="button-row">
                            <button
                              className="text-button danger-text"
                              disabled={busy}
                              onClick={() =>
                                command(
                                  { action: "coAuthorAnswer", id: p.id, answer: "no" },
                                  false,
                                  "Ortak önerenlerden çıkarıldın.",
                                ).then((b) => b && setDetail(null))
                              }
                            >
                              Beni çıkar
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  <div className="detail-meta">
                    <div>
                      <small>Bölüm</small>
                      <b>{p.operation}</b>
                    </div>
                    <div>
                      <small>İyileştirme alanı</small>
                      <b>
                        {p.category}
                        {p.subcategory ? " › " + p.subcategory : ""}
                      </b>
                    </div>
                    {p.proposalType && (
                      <div>
                        <small>Öneri tipi</small>
                        <b>{p.proposalType}</b>
                      </div>
                    )}
                    <div>
                      <small>Gönderim tarihi</small>
                      <b>{date(p.created)}</b>
                    </div>
                    {p.directorate && (
                      <div>
                        <small>Önerenin müdürlüğü</small>
                        <b>{p.directorate}</b>
                      </div>
                    )}
                    {p.location && (
                      <div>
                        <small>Lokasyon</small>
                        <b>{p.location}</b>
                      </div>
                    )}
                    {(state?.rewards || [])
                      .filter(
                        (r) =>
                          r.proposalId === p.id && r.status !== "İptal edildi",
                      )
                      .map((r) => {
                        const mine = r.recipients.find(
                          (x) => x.userId === user.id,
                        );
                        return (
                          <div key={r.id}>
                            <small>Ödül</small>
                            <b>
                              {r.ruleLabel} · {r.status}
                              {mine &&
                                r.kind !== "gift" &&
                                r.status !== "Reddedildi" &&
                                " · payın " +
                                  rewardText(r.kind, mine.value, r.ruleLabel)}
                              {!mine &&
                                r.kind !== "gift" &&
                                " · " +
                                  rewardText(r.kind, r.total, r.ruleLabel)}
                              {r.status === "Reddedildi" &&
                                r.note &&
                                " · " + r.note}
                            </b>
                          </div>
                        );
                      })}
                    {p.campaign && (
                      <div>
                        <small>Kampanya</small>
                        <b>
                          {state?.settings?.campaigns?.find(
                            (c) => c.id === p.campaign,
                          )?.title || "Silinmiş kampanya"}
                        </b>
                      </div>
                    )}
                    {(p as any).legacyNo && (
                      <div>
                        <small>Aktarım</small>
                        <b>
                          Eski sistemden aktarıldı · eski no{" "}
                          {(p as any).legacyNo}
                        </b>
                        {admin && (
                          <button
                            className="text-button danger-text"
                            onClick={() =>
                              open("deleteImported", { items: [p] })
                            }
                          >
                            <Trash2 size={14} /> Aktarılan kaydı sil
                          </button>
                        )}
                      </div>
                    )}
                    {(p.alreadyImplemented || p.quickKaizen) && (
                      <div>
                        <small>Hızlı kaizen</small>
                        <b>
                          {p.quickKaizen
                            ? "Uygulama yerinde doğrulandı; aksiyon planlama ve uygulama atlandı"
                            : p.status === STAGES[1] || p.status === STAGES[0]
                              ? "Öneren zaten uyguladığını söylüyor; bölüm sorumlusu doğrulayacak"
                              : "Öneren zaten uyguladığını söyledi; normal akışla ilerliyor"}
                        </b>
                      </div>
                    )}
                    {p.anonymous && (
                      <div>
                        <small>Gizlilik</small>
                        <b>
                          {p.author === user.id
                            ? "Anonim gönderdin; adın değerlendiricilere ve yöneticilere gösterilmez"
                            : "Anonim öneri"}
                        </b>
                      </div>
                    )}
                    {p.enteredBy && (
                      <div>
                        <small>Adına giren</small>
                        <b>{who(p.enteredBy)}</b>
                      </div>
                    )}
                    {(p.coAuthors || []).length > 0 && (
                      <div>
                        <small>Birlikte öneren</small>
                        <b>{p.coAuthors!.map(who).join(", ")}</b>
                      </div>
                    )}
                  </div>
                  <div className="text-section">
                    <h3>Mevcut durum / problem</h3>
                    <p>{p.problem}</p>
                  </div>
                  <div className="text-section solution">
                    <h3>
                      <Lightbulb size={17} /> Çözüm önerisi
                    </h3>
                    <p>{p.solution}</p>
                  </div>
                  {p.expectedBenefit && (
                    <div className="text-section">
                      <h3>Önerenin beklediği fayda</h3>
                      <p>{p.expectedBenefit}</p>
                    </div>
                  )}
                  {(p.duplicateOf || (p.duplicates || []).length > 0) && (
                    <div className="info-strip duplicate-links">
                      {p.duplicateOf && (
                        <span>
                          Bu öneri{" "}
                          <button
                            className="link-button"
                            onClick={() => selectDetail(p.duplicateOf!)}
                          >
                            {p.duplicateOf}
                          </button>{" "}
                          ile mükerrer olarak işaretlendi.
                        </span>
                      )}
                      {(p.duplicates || []).length > 0 && (
                        <span>
                          Bu öneriye bağlanan mükerrer öneriler:{" "}
                          {p.duplicates!.join(", ")}
                        </span>
                      )}
                    </div>
                  )}
                  <BeforeAfter
                    id={p.id}
                    attachments={p.attachments}
                    canAddAfter={
                      (STAGES.indexOf(p.status) >= 3 ||
                        p.status === "Kazanç düzeltmesi bekliyor") &&
                      (p.author === user.id ||
                        (p.coAuthors || []).includes(user.id) ||
                        p.owner === user.id ||
                        admin ||
                        p.actions.some((a) => a.owner === user.id))
                    }
                    prepare={prepareFile}
                    onAdd={(attachment) =>
                      command(
                        { action: "addAttachment", id: p.id, attachment },
                        false,
                        "Sonra görseli eklendi.",
                      )
                    }
                  />
                  <div className="text-section">
                    <h3>İlerleme</h3>
                    <div className="progress-steps">
                      {STAGES.map((s, i) => (
                        <div
                          key={s}
                          className={
                            (STAGES.indexOf(p.status) >= i ? "done" : "") +
                            (p.status === s ? " current" : "")
                          }
                        >
                          <span>
                            {STAGES.indexOf(p.status) > i ? (
                              <Check size={12} />
                            ) : (
                              i + 1
                            )}
                          </span>
                          <small>{s}</small>
                        </div>
                      ))}
                    </div>
                  </div>
                  {supportWaits(p).length > 0 && (
                    <div className="warning">
                      <Clock size={18} />
                      <span>
                        İlerlemek için beklenen birimler:{" "}
                        {supportWaits(p).map((w, i) => (
                          <React.Fragment key={w.id}>
                            {i > 0 && "; "}
                            <b>{w.unit}</b>
                            {w.ticket ? " · Talep " + w.ticket : ""}
                            {w.days !== undefined
                              ? " · " + w.days + " gündür"
                              : ""}
                          </React.Fragment>
                        ))}
                      </span>
                    </div>
                  )}
                  {(() => {
                    // Revizyon/ret açıklaması öneri sahibine görünür şekilde öne çıkarılır.
                    const key =
                      p.status === "Revizyon bekliyor"
                        ? "Revizyon istendi: "
                        : p.status === "Reddedildi"
                          ? " ret gerekçesi: "
                          : p.status === NOT_IMPLEMENTED
                            ? " uygulanamama gerekçesi: "
                            : "";
                    const h = key
                      ? p.history.find((x) => x.text.includes(key))
                      : null;
                    if (!h) return null;
                    return (
                      <div
                        className={
                          "decision-note " +
                          (p.status === "Reddedildi" ? "red" : "amber")
                        }
                        role="note"
                      >
                        <AlertCircle size={18} />
                        <div>
                          <b>
                            {p.status === "Reddedildi"
                              ? "Ret açıklaması"
                              : p.status === NOT_IMPLEMENTED
                                ? "Uygulanamadı"
                                : "Revizyon isteği"}
                          </b>
                          <p>
                            {h.text.slice(h.text.indexOf(key) + key.length)}
                          </p>
                          <small>
                            {who(h.actor)} ·{" "}
                            {gunYaz(h.at)}
                          </small>
                        </div>
                      </div>
                    );
                  })()}
                  {p.status === SAFETY && p.safety && (
                    <div className="decision-note amber" role="note">
                      <AlertCircle size={18} />
                      <div>
                        <b>
                          {p.safety.done
                            ? "İSG ilgilendi"
                            : "Acil risk · İSG'nin ilgilenmesi bekleniyor"}
                        </b>
                        {(p.safety.done?.note || p.safety.note) && (
                          <p>{p.safety.done?.note || p.safety.note}</p>
                        )}
                        <small>
                          {p.safety.done
                            ? who(p.safety.done.by)
                            : p.safety.to
                              ? who(p.safety.to)
                              : "Sistem yöneticileri"}
                        </small>
                      </div>
                    </div>
                  )}
                  {p.status === SAFETY &&
                    p.safety &&
                    !p.safety.done &&
                    (admin || p.safety.to === user.id) && (
                      <button
                        className="primary"
                        onClick={() => open("safetyAck", { reason: "" })}
                      >
                        İlgilenildi olarak kapat <Check size={16} />
                      </button>
                    )}
                  {ownerCanChange(p, user.id) && (
                    <div className="owner-change" role="group" aria-label="Önerini değiştir">
                      <p className="muted">
                        Değerlendirme başlamadı; önerini düzeltebilir ya da geri çekebilirsin.
                      </p>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() =>
                          open("editOwn", { title: p.title, problem: p.problem, solution: p.solution })
                        }
                      >
                        <Pencil size={16} /> Düzelt
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => open("withdraw", { reason: "" })}
                      >
                        <Ban size={16} /> Geri çek
                      </button>
                    </div>
                  )}
                  {p.status === "Revizyon bekliyor" &&
                    ([p.author, p.owner, p.enteredBy].includes(user.id) ||
                      admin) && (
                      <button
                        className="primary"
                        onClick={() =>
                          open("resubmit", {
                            problem: p.problem,
                            solution: p.solution,
                            attachments: [],
                          })
                        }
                      >
                        Düzenle ve tekrar gönder <Send size={16} />
                      </button>
                    )}
                  <section
                    className="comments"
                    aria-labelledby="comments-title"
                  >
                    <h4 id="comments-title">
                      <MessageSquare size={16} /> Sorular ve notlar
                      {(p.comments?.length || 0) > 0 && (
                        <small>{p.comments!.length}</small>
                      )}
                    </h4>
                    {(p.comments || []).length === 0 && (
                      <p className="muted">
                        Öneriyle ilgili soru sormak veya bilgi eklemek için yaz.
                        Öneren kişi ve sorumlular görür.
                      </p>
                    )}
                    <ul>
                      {(p.comments || []).map((c, i) => (
                        <li
                          key={i}
                          className={c.actor === user.id ? "own" : ""}
                        >
                          <Avatar name={who(c.actor)} small />
                          <div>
                            <small>
                              <b>{who(c.actor)}</b> ·{" "}
                              {anYaz(c.at)}
                            </small>
                            <p>{c.text}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <form
                      className="comment-form"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const ok = await command(
                          { action: "comment", id: p.id, text: commentText },
                          false,
                          "Mesajın eklendi.",
                        );
                        if (ok) setCommentText("");
                      }}
                    >
                      <label className="sr-only" htmlFor="comment-input">
                        Soru veya not yaz
                      </label>
                      <textarea
                        id="comment-input"
                        rows={2}
                        required
                        minLength={2}
                        maxLength={2000}
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Soru sor veya not ekle…"
                      />
                      <button
                        className="secondary"
                        disabled={busy || commentText.trim().length < 2}
                      >
                        <Send size={15} /> Gönder
                      </button>
                    </form>
                  </section>
                </>
              )}
              {detailTab === "actions" && (
                <>
                  {p.status === STAGES[3] &&
                    (p.actions.some(
                      (a) => !["Tamamlandı", "Yapılamadı"].includes(a.status),
                    ) ||
                      p.support.some(
                        (a) =>
                          a.blocking &&
                          ![
                            "Tamamlandı",
                            "İptal edildi",
                            "Yapılamadı",
                          ].includes(a.status),
                      )) && (
                      <div className="completion-guide">
                        <Clock size={19} />
                        <div>
                          <b>Uygulamayı tamamlamak için</b>
                          {p.actions.some(
                            (a) =>
                              !["Tamamlandı", "Yapılamadı"].includes(a.status),
                          ) && (
                            <p>
                              {
                                p.actions.filter(
                                  (a) =>
                                    !["Tamamlandı", "Yapılamadı"].includes(
                                      a.status,
                                    ),
                                ).length
                              }{" "}
                              aksiyonun sonuçlanması gerekiyor (yapıldı ya da
                              yapılamadı).
                            </p>
                          )}
                          {waiting(p).length > 0 && (
                            <p>
                              {waiting(p).join(", ")} desteği bekleniyor.{" "}
                              <button
                                className="text-button"
                                onClick={() => setDetailTab("support")}
                              >
                                Destek birimlerini aç <ArrowRight size={13} />
                              </button>
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  <div className="section-heading">
                    <div>
                      <h3>Aksiyon planı</h3>
                      <p>
                        {
                          p.actions.filter((a) =>
                            ["Tamamlandı", "Yapılamadı"].includes(a.status),
                          ).length
                        }{" "}
                        / {p.actions.length} aksiyon kapandı
                      </p>
                    </div>
                    {(admin ||
                      p.owner === user.id ||
                      (p.status === STAGES[4] && p.evaluator === user.id)) &&
                      ([STAGES[2], STAGES[3]].includes(p.status) ||
                        (p.status === STAGES[4] && !p.quickKaizen)) && (
                        <button
                          className="secondary"
                          onClick={() =>
                            open("addAction", {
                              title: "",
                              owner: p.owner,
                              due: "",
                            })
                          }
                        >
                          <Plus size={16} /> Aksiyon
                        </button>
                      )}
                  </div>
                  {p.actions.length ? (
                    p.actions.map((a) => (
                      <div className="task-card" key={a.id}>
                        <span
                          className={
                            "task-check " +
                            (a.status === "Tamamlandı" ? "done" : "")
                          }
                        >
                          <Check size={17} />
                        </span>
                        <div>
                          <b>{a.title}</b>
                          {a.description && (
                            <p className="task-note">{a.description}</p>
                          )}
                          {a.evidence && (
                            <p className="task-note evidence">
                              <CheckCircle2 size={13} /> Sonuç: {a.evidence}
                            </p>
                          )}
                          <small>
                            {who(a.owner)} · Hedef: {date(a.due)}{" "}
                            {!["Tamamlandı", "Yapılamadı"].includes(a.status) &&
                              a.due < todayTR() && (
                                <em>Gecikti</em>
                              )}
                          </small>
                        </div>
                        {!CLOSED.includes(p.status) &&
                        (admin ||
                          p.owner === user.id ||
                          (p.status === STAGES[4] &&
                            p.evaluator === user.id) ||
                          a.owner === user.id) ? (
                          actionClosed(a) ? (
                            <span className="action-state">
                              {a.status === "Tamamlandı" ? "Yapıldı" : a.status}
                              {[STAGES[3], STAGES[4]].includes(p.status) && (
                                <button
                                  className="text-button"
                                  disabled={busy}
                                  onClick={() =>
                                    open("actionReopen", {
                                      itemId: a.id,
                                      title: a.title,
                                      status: "Başlamadı",
                                      reason: "",
                                      was: p.status,
                                    })
                                  }
                                >
                                  Yeniden aç
                                </button>
                              )}
                            </span>
                          ) : (
                            <button
                              className="secondary"
                              disabled={busy}
                              onClick={() =>
                                open("actionDone", {
                                  itemId: a.id,
                                  title: a.title,
                                  status: "",
                                  evidence: "",
                                  reason: "",
                                })
                              }
                            >
                              <Check size={15} /> Kapat
                            </button>
                          )
                        ) : (
                          <span>
                            {!actionClosed(a)
                              ? "Açık"
                              : a.status === "Tamamlandı"
                                ? "Yapıldı"
                                : a.status}
                          </span>
                        )}
                        {!CLOSED.includes(p.status) &&
                          (admin || manager || p.owner === user.id) && (
                            <button
                              className="icon-button"
                              aria-label="Aksiyonu düzenle veya devret"
                              onClick={() =>
                                open("editWork", {
                                  ...a,
                                  itemId: a.id,
                                  kind: "action",
                                  reason: "",
                                })
                              }
                            >
                              <Settings2 size={15} />
                            </button>
                          )}
                      </div>
                    ))
                  ) : (
                    <div className="empty">
                      <ListChecks />
                      <h3>{p.quickKaizen ? "Aksiyon planı yok" : "Henüz aksiyon eklenmedi"}</h3>
                      <p>
                        {p.quickKaizen
                          ? "Öneri zaten uygulanmıştı; bölüm sorumlusu yerinde doğruladı, bu yüzden aksiyon aşaması atlandı."
                          : (admin || p.owner === user.id) &&
                        p.status === STAGES[2]
                          ? "“Aksiyon” ile yapılacak işi, sorumlusunu ve hedef tarihini ekle. Son aksiyon kapanınca öneri kazanç girişine geçer."
                          : "Aksiyon planı, bölüm değerlendirmesi kabul edildikten sonra oluşturulur."}
                      </p>
                    </div>
                  )}
                </>
              )}
              {detailTab === "support" && (
                <>
                  <div className="section-heading">
                    <div>
                      <h3>Beklenen destek birimleri</h3>
                      <p>
                        {canPickUnits(p)
                          ? "Yalnızca ilgili birimleri işaretle. Bekleme bittiğinde işareti kaldır."
                          : "Birimleri yalnız değerlendirici seçer; burada neyin beklendiğini görürsün."}
                      </p>
                    </div>
                  </div>
                  <div className="support-flags">
                    {state?.units.map((unit) => {
                      const bekliyor = birimBekliyor?.id === p.id && birimBekliyor.unit === unit ? birimBekliyor : null;
                      const checked = bekliyor ? bekliyor.selected : waiting(p).includes(unit);
                      return (
                        <label
                          key={unit}
                          className={
                            "support-flag " + (checked ? "is-selected" : "")
                          }
                        >
                          <input
                            type="checkbox"
                            aria-label={unit + " bekleniyor"}
                            checked={checked}
                            disabled={
                              busy ||
                              CLOSED.includes(p.status) ||
                              !canPickUnits(p)
                            }
                            onChange={(e) => {
                              const is = { id: p.id, unit, selected: e.target.checked };
                              setBirimBekliyor(is);
                              command({ action: "supportFlag", ...is }).finally(() => setBirimBekliyor(null));
                            }}
                          />
                          <span className="unit-icon">
                            {unit === "IT" ? (
                              <Monitor size={21} />
                            ) : unit === "Teknik İşler" ? (
                              <Settings2 size={21} />
                            ) : (
                              <Building2 size={21} />
                            )}
                          </span>
                          <b>{unit}</b>
                          <span className="support-flag-state">
                            {bekliyor ? "Kaydediliyor…" : checked ? "Bekleniyor" : "Bekleme yok"}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {supportWaits(p).length > 0 && (
                    <div className="ticket-list">
                      {supportWaits(p).map((w) => (
                        <TicketRow
                          key={w.id}
                          wait={w}
                          disabled={busy || !canPickUnits(p)}
                          onSave={(ticket) =>
                            command(
                              {
                                action: "supportTicket",
                                id: p.id,
                                itemId: w.id,
                                ticket,
                              },
                              false,
                              ticket
                                ? w.unit + " talep numarası kaydedildi."
                                : "Talep numarası silindi.",
                            )
                          }
                        />
                      ))}
                    </div>
                  )}
                  {canPickUnits(p) && (
                    <p className="support-selection-note">
                      Seçimler otomatik kaydedilir ve bekleme raporlarına
                      yansır. Destek biriminin kendi sistemindeki talep / iş
                      emri numarasını yazarsan takip oradan yapılır; gecikme
                      e-postaları bu numarayla gider.
                    </p>
                  )}
                  {CLOSED.includes(p.status) && (
                    <p className="support-selection-note">
                      Kapalı önerilerde destek seçimi değiştirilemez.
                    </p>
                  )}
                </>
              )}
              {detailTab === "gain" && (
                <>
                  <div className="impact-chain" aria-label="Etki zinciri">
                    <div>
                      <small>1 · Beklenen (öneri anında)</small>
                      <b>{p.expectedBenefit || "Yazılmadı"}</b>
                    </div>
                    <div className={p.gain?.valid ? "done" : ""}>
                      <small>2 · Gerçekleşen (uygulama sonrası ölçüm)</small>
                      <b>
                        {p.gain?.valid
                          ? (p.gain.type === "Parasal"
                              ? money(p.gain.amount) + " · " + p.gain.period
                              : p.gain.type) +
                            (p.gain.before || p.gain.after
                              ? ` · ${p.gain.before || "?"} → ${p.gain.after || "?"}`
                              : "")
                          : "Henüz ölçülmedi"}
                      </b>
                    </div>
                    <div className={p.gain?.valid && p.gain?.approved ? "done" : ""}>
                      <small>3 · Onaylı (müdür)</small>
                      <b>
                        {p.gain?.valid && p.gain?.approved
                          ? `${who(p.gain.approver)}${p.gain.approvedAt ? " · " + gunYaz(p.gain.approvedAt) : ""}`
                          : p.gain?.valid
                            ? "Onay bekliyor"
                            : "—"}
                      </b>
                    </div>
                  </div>
                  {p.gain ? (
                    <>
                      <div className="gain-hero">
                        <span>
                          {p.gain.type} kazanım
                          {parasal(p.gain) && <> · {p.gain.period}</>}
                        </span>
                        <strong>
                          {p.gain.type === "Parasal"
                            ? money(p.gain.amount)
                            : p.gain.type + " iyileştirmesi"}
                        </strong>
                        <span className="subtle-tag">
                          {!p.gain.valid
                            ? "Geçmiş kayıt · geçerli değil"
                            : p.gain.approved
                              ? "Müdür onaylı"
                              : "Müdür onayı bekliyor"}
                        </span>
                      </div>
                      <div className="detail-meta">
                        {/* Önce / sonra 29 Aralık 2026'da formdan kalktı; eski kayıtlarda görünür. */}
                        {p.gain.before && (
                          <div>
                            <small>Önce</small>
                            <b>{p.gain.before}</b>
                          </div>
                        )}
                        {p.gain.after && (
                          <div>
                            <small>Sonra</small>
                            <b>{p.gain.after}</b>
                          </div>
                        )}
                        {(parasal(p.gain) || p.gain.cost > 0) && (
                          <div>
                            <small>Uygulama maliyeti</small>
                            <b>{money(p.gain.cost)}</b>
                            {p.gain.costItems &&
                              MALIYET_KALEMLERI.filter(([k]) => p.gain.costItems[k]).map(([k, ad]) => (
                                <small key={k}>
                                  {ad}: {money(p.gain.costItems[k])}
                                </small>
                              ))}
                          </div>
                        )}
                        {p.gain.type === "Parasal" && (
                          <>
                            <div>
                              <small>İlk yıl net kazanç</small>
                              <b>{money(gainFigures(p.gain).net)}</b>
                            </div>
                            <div>
                              <small>Maliyetin geri dönüşü</small>
                              <b>
                                {gainFigures(p.gain).paybackMonths !== null
                                  ? gainFigures(
                                      p.gain,
                                    ).paybackMonths!.toLocaleString(intlLocale()) +
                                    " ay"
                                  : p.gain.cost > 0
                                    ? "—"
                                    : "Maliyet yok"}
                              </b>
                            </div>
                          </>
                        )}
                        <div>
                          <small>Kazanç onaylayıcısı</small>
                          <b>
                            {p.gain.approver
                              ? who(p.gain.approver)
                              : who(
                                  users.find((u) => u.id === p.evaluator)
                                    ?.manager || "",
                                )}
                          </b>
                        </div>
                      </div>
                      <div className="text-section">
                        <h3>Hesaplama ve ölçüm dayanağı</h3>
                        <p>{p.gain.explanation}</p>
                      </div>
                      {p.gain.check && (
                        <div className="text-section">
                          <h3>Kazanç kontrolü</h3>
                          <p>
                            <b>{p.gain.check.result}</b>
                            {" · "}
                            {money(p.gain.check.amount)} · {p.gain.period}
                          </p>
                          <p>{p.gain.check.note}</p>
                          <p className="muted">
                            {who(p.gain.check.by)} · {gunYaz(p.gain.check.at)} ·
                            onaylı kazanç, puan ve ödül değişmedi
                          </p>
                        </div>
                      )}
                      {!p.gain.check && gainCheckDate(p, state) && !kontrol(p) && (
                        <p className="muted">
                          Kazanç kontrolü {gunYaz(gainCheckDate(p, state)!)} günü
                          yapılacak.
                        </p>
                      )}
                      {p.gain.previous?.length > 0 && (
                        <details>
                          <summary>
                            Önceki kazanç kayıtları ({p.gain.previous.length})
                          </summary>
                          {p.gain.previous.map((g: any, i: number) => (
                            <p key={i}>
                              {parasal(g) ? (
                                <>
                                  {money(g.amount)} · {g.period}
                                </>
                              ) : (
                                g.type
                              )}{" "}
                              · {g.explanation}
                              {g.check && (
                                <> · Kontrol sonucu: {g.check.result}</>
                              )}
                            </p>
                          ))}
                        </details>
                      )}
                    </>
                  ) : (
                    <div className="empty">
                      <TrendingUp />
                      <h3>Kazanç henüz girilmedi</h3>
                      <p>
                        Uygulama tamamlandığında ölçüm ve hesaplamalar
                        kaydedilir.
                      </p>
                    </div>
                  )}
                  {p.gain?.editedBy && (
                    <div className="text-section">
                      <h3>Müdür kazancı değiştirdi</h3>
                      <p>{p.gain.editedBy.reason}</p>
                      <p className="muted">
                        {who(p.gain.editedBy.by)} · {gunYaz(p.gain.editedBy.at)}
                      </p>
                    </div>
                  )}
                  {(p.spread || yaygGirer(p)) && (
                    <div className="text-section">
                      <h3>Yaygınlaştırma</h3>
                      <p>
                        {yaygMetni(p) ||
                          "Henüz yazılmadı. Öneri başka bölümlerde de uygulandıysa puanlamadan önce yaz."}
                      </p>
                      {p.spread?.note && <p className="muted">{p.spread.note}</p>}
                      {yaygGirer(p) && (
                        <button
                          className="secondary"
                          onClick={() => open("spread", { operations: p.spread?.operations || [], note: p.spread?.note || "" })}
                        >
                          {p.spread ? "Yaygınlaştırmayı düzelt" : "Uygulandığı bölümleri yaz"}
                        </button>
                      )}
                    </div>
                  )}
                  {p.score && (
                    <div className="score-card">
                      <div>
                        <h3>Kaizen puanı</h3>
                        <p>
                          {p.score.imported
                            ? "Eski sistemden aktarılan puan · kriter kırılımı yok"
                            : p.score.valid
                              ? "Geçerli puanlama"
                              : "Geçmiş puanlama · geçerli değil"}
                        </p>
                        {isLegacyScore(p.score) ? (
                          <span
                            className="status-chip legacy-score"
                            title="Bu puan 2.2.0 öncesi formülle (ölçek ve ağırlık) verildi; puan sınıfına girmez."
                          >
                            Eski tablo · sınıfsız
                          </span>
                        ) : (
                          <span className="status-chip grade-chip">
                            Sınıf {scoreGrade(p.score, scoringOf(state).grades)}
                          </span>
                        )}
                      </div>
                      <strong>
                        {p.score.total}
                        <small>/100</small>
                      </strong>
                    </div>
                  )}
                  {p.score?.criteria?.length > 0 && (
                    <ul className="score-breakdown" aria-label="Puan kırılımı">
                      {p.score.criteria.map((c: any) =>
                        isLegacyScore(p.score) ? (
                          <li key={c.name}>
                            <span>{c.name}</span>
                            <b>
                              {c.value}/{p.score.scale}
                            </b>
                            {p.score.criteria.some(
                              (x: any) => x.weight !== c.weight,
                            ) && <small>ağırlık {c.weight}</small>}
                          </li>
                        ) : (
                          <li key={c.name}>
                            <span>{c.name}</span>
                            <b>
                              {c.points}/{c.max}
                            </b>
                            <small>{c.label}</small>
                          </li>
                        ),
                      )}
                    </ul>
                  )}
                </>
              )}
              {detailTab === "history" && (
                <div className="timeline">
                  {[...p.history]
                    .sort((a, b) => b.at.localeCompare(a.at))
                    .map((h, i) => (
                      <div key={i}>
                        <span className="timeline-dot" />
                        <div>
                          <small>
                            {anYaz(h.at)} ·{" "}
                            {who(h.actor)}
                          </small>
                          <p>{h.text}</p>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
            <div
              className="drawer-footer"
              role="group"
              aria-label="Öneri işlemleri"
            >
              <div className="buttons">
                {(admin || p.owner === user.id) &&
                  [STAGES[0], STAGES[1]].includes(p.status) && (
                    <>
                      <button
                        disabled={busy}
                        className="primary"
                        onClick={() => open("accept", { note: "", proposalType: p.proposalType || "" })}
                      >
                        <Check size={16} /> Kabul et
                      </button>
                      <button
                        className="danger-outline"
                        onClick={() =>
                          open("reject", { reason: "", reasonCode: "" })
                        }
                      >
                        Reddet
                      </button>
                      <button
                        className="secondary"
                        onClick={() => open("revision", { reason: "" })}
                      >
                        Revizyon iste
                      </button>
                      <button
                        className="secondary"
                        onClick={() =>
                          open("forward", { operation: "", reason: "" })
                        }
                      >
                        Yönlendir
                      </button>
                      {p.status === STAGES[0] && (
                        <button
                          className="secondary"
                          onClick={() =>
                            open("correct", { operation: p.operation, category: p.category })
                          }
                        >
                          Bölümü / alanı düzelt
                        </button>
                      )}
                      <button
                        className="secondary"
                        onClick={() => open("safety", { reason: "" })}
                      >
                        Acil risk: İSG'ye ilet
                      </button>
                    </>
                  )}
                {(admin || p.owner === user.id) &&
                  [STAGES[2], STAGES[3]].includes(p.status) &&
                  implementationState(p) === "ready" && (
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() =>
                        command(
                          { action: "finish", id: p.id, outcome: "implemented" },
                          true,
                          "Öneri kazanç girişine geçti.",
                        )
                      }
                    >
                      Kazanç girişine geç <ArrowRight size={16} />
                    </button>
                  )}
                {(admin || p.owner === user.id) &&
                  [STAGES[2], STAGES[3]].includes(p.status) && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      open("finish", {
                        outcome: "notImplemented",
                        reasonCode: "",
                        reason: "",
                      })
                    }
                  >
                    Uygulanamadı olarak kapat
                  </button>
                )}
                {(admin || p.owner === user.id) &&
                  [STAGES[4], "Kazanç düzeltmesi bekliyor"].includes(
                    p.status,
                  ) && (
                    <button
                      className="primary"
                      onClick={() =>
                        open("gain", kazancTaslagi(p.gain))
                      }
                    >
                      Kazanç gir <TrendingUp size={16} />
                    </button>
                  )}
                {kontrol(p) && (admin || kontrol(p)!.owner === user.id) && (
                  <button
                    className="primary"
                    onClick={() =>
                      open("gainCheck", { result: "", amount: "", note: "" })
                    }
                  >
                    Kazancı yeniden ölç <TrendingUp size={16} />
                  </button>
                )}
                {(admin || p.owner === user.id) && p.status === STAGES[5] && (
                  <>
                    <span className="muted">
                      {p.gain?.evaluatorPending
                        ? "1. onay: değerlendirici. Sonra müdürü onaylar."
                        : "Son onay: müdür."}
                    </span>
                    <input
                      id={"gain-note-" + p.id}
                      className="gain-note"
                      maxLength={500}
                      aria-label="Onay notu (isteğe bağlı)"
                      placeholder="Onay notu (isteğe bağlı): hangi kaynakla doğrulandı?"
                    />
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() =>
                        command({
                          action: "gainApprove",
                          id: p.id,
                          note: (
                            document.getElementById(
                              "gain-note-" + p.id,
                            ) as HTMLInputElement | null
                          )?.value,
                        })
                      }
                    >
                      Kazancı onayla <Check size={16} />
                    </button>
                    {!p.gain?.evaluatorPending && (
                      <button
                        className="secondary"
                        onClick={() => open("gainEdit", { ...kazancTaslagi(p.gain), reason: "" })}
                      >
                        Kazancı değiştir
                      </button>
                    )}
                    <button
                      className="secondary"
                      onClick={() => open("gainReturn", { reason: "" })}
                    >
                      Düzeltmeye gönder
                    </button>
                  </>
                )}
                {(admin || p.owner === user.id) && p.status === STAGES[6] && (
                  <button
                    className="primary"
                    onClick={() =>
                      open("score", {
                        // 0 = henüz seçilmedi: hazır orta puan, kimsenin vermediği bir değerlendirmeyi kaydettirirdi.
                        values: scoringOf(state).criteria.map(() => 0),
                      })
                    }
                  >
                    Puanla ve tamamla <CheckCheck size={17} />
                  </button>
                )}
              </div>
              {canManage && (
                <button
                  type="button"
                  className="process-launcher"
                  onClick={() => open("process")}
                >
                  <Settings2 size={16} /> Süreç işlemleri{" "}
                  <ChevronRight size={16} />
                </button>
              )}
            </div>
          </section>
        </div>
      )}
      {modal && (
        <div className="modal-backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            className="modal"
          >
            <div className="modal-heading">
              <h2 id="modal-title" tabIndex={-1}>
                {
                  {
                    process: "Süreç işlemleri",
                    accept: "Öneriyi kabul et",
                    correct: "Bölümü ya da alanı düzelt",
                    spread: "Yaygınlaştırma",
                    gainEdit: "Kazancı değiştir",
                    reports: "Durum panosu raporları",
                    org: "Kurum / birim adı",
                    reassign: "Kullanıcının işlerini devret",
                    actionDone: "Aksiyonu kapat",
                    actionReopen: "Aksiyonu yeniden aç",
                    finish: "Uygulama sonucu",
                    undoTransfer: "Devri geri al",
                    deleteImported: draft.batch
                      ? "Aktarımı geri al"
                      : "Aktarılan kayıtları sil",
                    duplicate: "Mükerrer olarak işaretle",
                    cikis: "Çıkış yapılsın mı?",
                    prefs: "Bildirim tercihim",
                    resetPass: "Şifreyi sıfırla",
                    tempPass: "Geçici şifre",
                    reject: "Öneriyi reddet",
                    revision: "Revizyon iste",
                    forward: "Öneriyi yönlendir",
                    safety: "Acil riski İSG'ye ilet",
                    safetyAck: "Riskle ilgilenildi",
                    mergeOperation: "Bölümü birleştir / kapat",
                    leave: "İzin tarihleri",
                    transfer: "İşi devret",
                    bulkTransfer: "Seçili işleri devret",
                    rollback: "Önceki aşamaya geri al",
                    cancel: "Öneriyi iptal et",
                    withdraw: "Öneriyi geri çek",
                    editOwn: "Öneriyi düzelt",
                    editWork: "İşi düzenle / devret",
                    addAction: "Aksiyon ekle",
                    support: "Destek işi aç",
                    gain: "Kazanç bilgileri",
                    gainCheck: "Kazancı yeniden ölç",
                    gainReturn: "Kazancı düzeltmeye gönder",
                    score: "Kaizen puanlaması",
                    matrix: "Atama matrisini düzenle",
                    unit: "Destek birimi ekle",
                    operation: "Bölüm ekle",
                    user: draft.userId
                      ? "Kullanıcıyı düzenle"
                      : "Kullanıcı ekle",
                    resubmit: "Öneriyi revize et",
                  }[modal.type as string]
                }
              </h2>
              <button
                className="icon-button"
                aria-label="Pencereyi kapat"
                onClick={() => {
                  setModal(null);
                  setError("");
                }}
              >
                <X />
              </button>
            </div>
            <form onSubmit={submitModal}>
              <div className="modal-body">
                {demodaKapali && (
                  <div className="warning" role="status">
                    <AlertCircle size={18} />
                    <span>Canlı demoda kullanıcı ekleme, düzenleme ve şifre işlemleri kapalı; form yalnız incelemek için açılır. Kendi kurulumunda çalışır.</span>
                  </div>
                )}
                {modal.type === "cikis" && <p>Kaydedilmemiş değişiklik var; çıkarsan silinir.</p>}
                {modal.type === "deleteImported" && (
                  <div className="delete-imported">
                    <p>
                      <b>{draft.items.length} aktarılan öneri</b> kalıcı olarak
                      silinecek. Bu işlem geri alınamaz; gerekirse aynı dosya
                      yeniden aktarılabilir.
                    </p>
                    <p className="muted">
                      Eski no:{" "}
                      {draft.items
                        .slice(0, 12)
                        .map((p: any) => p.legacyNo)
                        .join(", ")}
                      {draft.items.length > 12 &&
                        ` … ve ${draft.items.length - 12} kayıt daha`}
                    </p>
                    {draft.items.some(
                      (p: any) =>
                        p.history.some((h: any) => h.at > p.imported.at) ||
                        (p.comments || []).length,
                    ) && (
                      <p className="warn-text" role="note">
                        Dikkat:{" "}
                        {
                          draft.items.filter(
                            (p: any) =>
                              p.history.some(
                                (h: any) => h.at > p.imported.at,
                              ) || (p.comments || []).length,
                          ).length
                        }{" "}
                        kayıtta aktarımdan sonra işlem yapılmış (aşama, aksiyon,
                        yorum). Bunlar da silinir.
                      </p>
                    )}
                    {draft.batch && (
                      <p className="muted">
                        Bu aktarımla açılan pasif kullanıcılar, başka bir
                        kayıtta geçmiyorsa silinir.
                      </p>
                    )}
                  </div>
                )}
                {[
                  "reject",
                  "revision",
                  "forward",
                  "transfer",
                  "bulkTransfer",
                  "rollback",
                  "cancel",
                  "gainReturn",
                  "safety",
                  "safetyAck",
                ].includes(modal.type) && (
                  <>
                    {modal.type === "rollback" && (
                      <>
                        <div className="warning">
                          <RotateCcw size={20} />
                          <span>
                            Sonraki aşamaların onayları yeniden alınır. Geçmiş
                            kayıtlar silinmez.
                          </span>
                        </div>
                        <Field label="Hedef aşama">
                          <select
                            value={draft.target}
                            onChange={(e) =>
                              setDraft({ ...draft, target: e.target.value })
                            }
                          >
                            {STAGES.slice(
                              0,
                              p
                                ? STAGES.indexOf(p.status) > -1
                                  ? STAGES.indexOf(p.status)
                                  : STAGES.indexOf(
                                      p.status === "Revizyon bekliyor"
                                        ? p.revisionTarget || STAGES[0]
                                        : p.status ===
                                            "Kazanç düzeltmesi bekliyor"
                                          ? STAGES[4]
                                          : p.lastActiveStage || STAGES[0],
                                    ) + 1
                                : 0,
                            ).map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                          </select>
                        </Field>
                      </>
                    )}
                    {modal.type === "cancel" && (
                      <div className="warning">
                        <Ban size={18} />
                        <span>
                          Açık işler sonlandırılır. Kazanç ve puan güncel
                          toplamların dışında kalır.
                        </span>
                      </div>
                    )}
                    {modal.type === "forward" && (
                      <>
                        <div
                          className="segmented forward-mode"
                          role="radiogroup"
                          aria-label="Yönlendirme türü"
                        >
                          <button
                            type="button"
                            role="radio"
                            aria-checked={!draft.byPerson}
                            className={!draft.byPerson ? "active" : ""}
                            onClick={() =>
                              setDraft({
                                ...draft,
                                byPerson: false,
                                toUser: "",
                              })
                            }
                          >
                            Başka bölüme
                          </button>
                          <button
                            type="button"
                            role="radio"
                            aria-checked={!!draft.byPerson}
                            className={draft.byPerson ? "active" : ""}
                            onClick={() =>
                              setDraft({ ...draft, byPerson: true })
                            }
                          >
                            Başka kişiye
                          </button>
                        </div>
                        {draft.byPerson ? (
                          <>
                            <Field label="Değerlendirecek kişi *">
                              {userSelect(
                                draft.toUser,
                                (v) => setDraft({ ...draft, toUser: v }),
                                false,
                                (x) =>
                                  !!p &&
                                  canEvaluate(x, p.status, state?.matrix || []) &&
                                  x.id !== p.owner &&
                                  (p.anonymous ||
                                    (x.id !== p.author &&
                                      !(p.coAuthors || []).includes(x.id))),
                              )}
                            </Field>
                            <div className="info-strip">
                              Bölüm ({p?.operation}) aynı kalır; değerlendirme
                              seçtiğin kişiye geçer. Yönlendirme geri
                              alınabilir.
                            </div>
                            <div className="info-strip">
                              Listede yalnız bu aşamada değerlendirme yetkisi
                              olanlar var.
                            </div>
                          </>
                        ) : (
                          <>
                            <Field label="Yeni bölüm">
                              <select
                                required
                                value={draft.operation}
                                onChange={(e) =>
                                  setDraft({
                                    ...draft,
                                    operation: e.target.value,
                                  })
                                }
                              >
                                <option value="" disabled>
                                  Bölüm seç
                                </option>
                                {state?.operations.filter((x) => x !== p?.operation).map((x) => (
                                  <option key={x}>{x}</option>
                                ))}
                              </select>
                            </Field>
                            {draft.operation && (
                              <div className="info-strip">
                                Yeni sorumlu:{" "}
                                {who(
                                  state?.matrix.find(
                                    (r) => r.operation === draft.operation,
                                  )?.[
                                    p?.status === STAGES[0]
                                      ? "pre"
                                      : "operationOwner"
                                  ] || "",
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </>
                    )}
                    {modal.type === "forward" &&
                      (p?.forwards || 0) >= MAX_FORWARDS &&
                      !admin &&
                      !MANAGER_ROLES.includes(user.role) && (
                        <div className="warning">
                          <AlertCircle size={18} />
                          <span>
                            Öneri karar verilmeden 2 kez yönlendirildi. Bu kez
                            seçimin yerine üst sorumluya gidecek.
                          </span>
                        </div>
                      )}
                    {["transfer", "bulkTransfer"].includes(modal.type) && (
                      <Field label="Yeni sorumlu">
                        {userSelect(
                          draft.owner,
                          (v) => setDraft({ ...draft, owner: v }),
                          false,
                          // Kazanç onayında kazancı giren kişi listede görünmez (sunucu da reddeder)
                          // Genel müdüre günlük iş devredilmez; şimdiki sorumlu da seçenek değildir.
                          modal.type === "transfer"
                            ? (x) =>
                                x.id !== p?.owner &&
                                x.role !== "gm" &&
                                (p?.status !== STAGES[5] || x.id !== p?.gain?.by)
                            : (x) => x.role !== "gm",
                        )}
                      </Field>
                    )}
                    {modal.type === "reject" && (
                      <Field label="Ret nedeni *">
                        <select
                          required
                          value={draft.reasonCode || ""}
                          onChange={(e) =>
                            setDraft({ ...draft, reasonCode: e.target.value })
                          }
                        >
                          <option value="" disabled>
                            Neden seç
                          </option>
                          {activeNames(state, "rejectReasons").map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </Field>
                    )}
                    {modal.type === "reject" && draft.reasonCode === "Mükerrer öneri" && (
                      <Field label="Hangi önerinin tekrarı? *" hint="Öneri numarası. İki öneri birbirine bağlanır.">
                        <input
                          required
                          pattern="\s*[A-Za-z]{2}-\d{4}-\d{3,}\s*"
                          title="KZ-2026-0014 biçiminde"
                          placeholder="KZ-2026-0014"
                          value={draft.of || ""}
                          onChange={(e) => setDraft({ ...draft, of: e.target.value.toUpperCase() })}
                        />
                      </Field>
                    )}
                    <Field
                      label={
                        modal.type === "reject"
                          ? "Öneri sahibine açıklama *"
                          : "Gerekçe *"
                      }
                      hint={
                        modal.type === "reject"
                          ? "Öneren kişi bu açıklamayı görür. Neden uygun bulunmadığını kısaca açıkla."
                          : modal.type === "revision"
                            ? "Öneren kişi neyi düzeltmesi gerektiğini buradan görür."
                            : undefined
                      }
                    >
                      <textarea
                        rows={3}
                        required
                        minLength={MIN_METIN}
                        value={draft.reason}
                        onChange={(e) =>
                          setDraft({ ...draft, reason: e.target.value })
                        }
                        placeholder="İşlem gerekçesini yazın…"
                      />
                    </Field>
                  </>
                )}
                {modal.type === "reassign" && (
                  <>
                    {(() => {
                      const w = workload(draft.from);
                      return (
                        <div className="info-strip">
                          <b>{who(draft.from)}</b> üzerindeki {w.proposals} açık
                          öneri, {w.actions} açık aksiyon ve {w.matrix} matris
                          görevi seçeceğin kişiye aktarılır. Her kayda devir
                          notu düşülür.
                        </div>
                      );
                    })()}
                    <Field label="Devralacak kişi *">
                      {userSelect(draft.to, (v) =>
                        setDraft({ ...draft, to: v }),
                      )}
                    </Field>
                    <Field label="Gerekçe *">
                      <textarea
                        rows={2}
                        required
                        minLength={MIN_METIN}
                        value={draft.reason}
                        onChange={(e) =>
                          setDraft({ ...draft, reason: e.target.value })
                        }
                        placeholder="Örn. Görev değişikliği, işten ayrılma"
                      />
                    </Field>
                  </>
                )}
                {modal.type === "org" && (
                  <Field
                    label="Ad"
                    hint="Örn. Lojistik, Üretim, Genel Müdürlük"
                  >
                    <input
                      required
                      minLength={2}
                      maxLength={60}
                      value={draft.orgName || ""}
                      onChange={(e) =>
                        setDraft({ ...draft, orgName: e.target.value })
                      }
                    />
                  </Field>
                )}
                {modal.type === "reports" && (
                  <fieldset className="report-toggles">
                    <legend>Kullanıcılara gösterilecek raporlar</legend>
                    {REPORTS.map((r) => {
                      const active = !(draft.disabledReports || []).includes(
                        r.id,
                      );
                      return (
                        <label key={r.id} className="toggle-row">
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                disabledReports: e.target.checked
                                  ? (draft.disabledReports || []).filter(
                                      (x: string) => x !== r.id,
                                    )
                                  : [...(draft.disabledReports || []), r.id],
                              })
                            }
                          />
                          <span>
                            <b>{r.title}</b>
                            <small>{r.hint}</small>
                          </span>
                          <em className={active ? "on" : "off"}>
                            {active ? "Aktif" : "Pasif"}
                          </em>
                        </label>
                      );
                    })}
                    <p className="muted">
                      Pasif raporlar tüm kullanıcılar için panodan kalkar;
                      veriler silinmez.
                    </p>
                  </fieldset>
                )}
                {modal.type === "accept" &&
                  p &&
                  p.status === STAGES[1] &&
                  p.alreadyImplemented && (
                    <fieldset className="radio-group quick-kaizen-choice">
                      <legend>
                        Öneren zaten uyguladığını söylüyor. Uygulamayı yerinde
                        gördünüz mü?
                      </legend>
                      <label className="checkbox-line">
                        <input
                          type="radio"
                          name="implemented"
                          required
                          checked={draft.implemented === true}
                          onChange={() =>
                            setDraft({ ...draft, implemented: true })
                          }
                        />
                        Evet, uygulanmış: aksiyon planlama ve uygulamayı atla,
                        kazanç girişine geç
                      </label>
                      <label className="checkbox-line">
                        <input
                          type="radio"
                          name="implemented"
                          required
                          checked={draft.implemented === false}
                          onChange={() =>
                            setDraft({ ...draft, implemented: false })
                          }
                        />
                        Hayır ya da eksik: normal akışla aksiyon planlamaya geç
                      </label>
                    </fieldset>
                  )}
                {modal.type === "correct" && p && (
                  <>
                    <Field label="Bölüm *">
                      <select value={draft.operation} onChange={(e) => setDraft({ ...draft, operation: e.target.value })}>
                        {state?.operations.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="İyileştirme alanı *">
                      <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                        {[...new Set([p.category, ...activeNames(state, "categories")])].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </Field>
                    <div className="info-strip">
                      Düzeltme geçmişte görünür, yönlendirme sayılmaz. Yeni bölümün ön değerlendiricisi başka biriyse öneri ona geçer.
                    </div>
                  </>
                )}
                {modal.type === "spread" && p && (
                  <>
                    <fieldset className="radio-group yayginlastirma">
                      <legend>Öneri başka hangi bölümlerde uygulandı?</legend>
                      {state?.operations.filter((x) => x !== p.operation).map((x) => (
                        <label className="checkbox-line" key={x}>
                          <input
                            type="checkbox"
                            checked={draft.operations.includes(x)}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                operations: e.target.checked
                                  ? [...draft.operations, x]
                                  : draft.operations.filter((y: string) => y !== x),
                              })
                            }
                          />
                          {x}
                        </label>
                      ))}
                    </fieldset>
                    <div className="info-strip">
                      Puanlayan kişi yaygınlığı buna göre puanlar. Hiçbirini seçmezsen “başka bölümde uygulanmadı” olarak kaydedilir.
                    </div>
                    <Field label="Not (isteğe bağlı)">
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={draft.note || ""}
                        onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                      />
                    </Field>
                  </>
                )}
                {modal.type === "accept" && p && (
                  <>
                    <div className="info-strip">
                      Öneri{" "}
                      <b>
                        {p.status === STAGES[0]
                          ? STAGES[1]
                          : p.alreadyImplemented && draft.implemented === true
                            ? STAGES[4]
                            : STAGES[2]}
                      </b>{" "}
                      aşamasına geçecek
                      {p.status === STAGES[0] && ![p.author, ...(p.coAuthors || [])].includes(state?.matrix.find((r) => r.operation === p.operation)?.operationOwner) && (
                        <>
                          {" "}
                          · Sorumlu:{" "}
                          <b>
                            {who(
                              state?.matrix.find(
                                (r) => r.operation === p.operation,
                              )?.operationOwner || "",
                            )}
                          </b>
                        </>
                      )}
                    </div>
                    {p.status === STAGES[1] && (
                      <Field label="Öneri tipi *" hint="Raporlarda dağılımı görülür. Liste Tanımlar'dan yönetilir.">
                        <select
                          required
                          value={draft.proposalType || ""}
                          onChange={(e) => setDraft({ ...draft, proposalType: e.target.value })}
                        >
                          <option value="" disabled>
                            Tip seç
                          </option>
                          {activeNames(state, "proposalTypes").map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </Field>
                    )}
                    {p.status === STAGES[0] && (
                      <DuplicateGate
                        id={p.id}
                        value={draft.notDuplicate || ""}
                        onChange={(v) => setDraft({ ...draft, notDuplicate: v })}
                      />
                    )}
                    <Field
                      label="Not (isteğe bağlı)"
                      hint="Bir sonraki sorumluya iletmek istediğin bilgi."
                    >
                      <textarea
                        rows={3}
                        maxLength={1000}
                        value={draft.note || ""}
                        onChange={(e) =>
                          setDraft({ ...draft, note: e.target.value })
                        }
                        placeholder="Örn. Benzer bir uygulama Toplama'da denendi, sonuçlarına bakılabilir."
                      />
                    </Field>
                  </>
                )}
                {["addAction", "editWork"].includes(modal.type) && (
                  <>
                    <Field label="Yapılacak iş *">
                      <input
                        required
                        minLength={MIN_METIN}
                        maxLength={200}
                        value={draft.title}
                        onChange={(e) =>
                          setDraft({ ...draft, title: e.target.value })
                        }
                      />
                    </Field>
                    <Field label="Sorumlu *">
                      {userSelect(draft.owner, (v) =>
                        setDraft({ ...draft, owner: v }),
                      )}
                    </Field>
                    <Field
                      label="Hedef tarih *"
                      hint={
                        modal.type === "addAction"
                          ? "Yeni aksiyonun hedefi bugünden önce olamaz."
                          : undefined
                      }
                    >
                      <input
                        required
                        type="date"
                        min={modal.type === "addAction" ? todayTR() : "2000-01-01"}
                        max="2100-12-31"
                        value={draft.due}
                        onChange={(e) =>
                          setDraft({ ...draft, due: e.target.value })
                        }
                      />
                    </Field>
                    <Field
                      label="Açıklama"
                      hint="Ne yapılacak, nasıl ölçülecek? İsteğe bağlı."
                    >
                      <textarea
                        rows={2}
                        maxLength={1000}
                        value={draft.description || ""}
                        onChange={(e) =>
                          setDraft({ ...draft, description: e.target.value })
                        }
                      />
                    </Field>
                  </>
                )}
                {modal.type === "resetPass" && (
                  <p>
                    <b>{draft.name}</b> için tek kullanımlık yeni bir geçici
                    şifre oluşturulur. Eski şifresi geçersiz olur, açık
                    oturumları kapanır ve ilk girişte kendi şifresini
                    belirlemesi istenir.
                  </p>
                )}
                {modal.type === "tempPass" && (
                  <div className="temp-pass">
                    <p>
                      <b>{draft.name}</b> şu bilgilerle giriş yapar. İlk
                      girişte kendi şifresini belirlemesi istenir.
                    </p>
                    <dl>
                      <dt>Kullanıcı adı</dt>
                      <dd>
                        <code>{draft.username}</code>
                      </dd>
                      <dt>Geçici şifre</dt>
                      <dd>
                        <code className="temp-pass-code">{draft.password}</code>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() =>
                            navigator.clipboard
                              ?.writeText(draft.password)
                              .then(() => alert("Geçici şifre kopyalandı."))
                          }
                        >
                          Kopyala
                        </button>
                      </dd>
                    </dl>
                    <p className="muted">
                      Bu şifre yalnızca şimdi gösterilir ve hiçbir yerde
                      saklanmaz. Kişiye güvenli bir yoldan ilet; kaybolursa
                      Kullanıcılar ekranından yeniden sıfırlayabilirsin.
                    </p>
                  </div>
                )}
                {modal.type === "prefs" && (
                  <fieldset className="choice-list">
                    <legend>Bana e-postayı ne zaman gönderelim?</legend>
                    {[
                      [
                        "instant",
                        "Anında",
                        "Bir şey değiştiğinde hemen. Kısa sürede çok olay olursa tek e-postada toplanır.",
                      ],
                      [
                        "digest",
                        "Günlük özet",
                        "Gün içindekiler sabah tek e-postada gelir.",
                      ],
                      [
                        "off",
                        "Kapalı",
                        "E-posta gelmez; değişiklikleri uygulamadan takip edersin.",
                      ],
                    ].map(([v, t, d]) => (
                      <label key={v} className="choice">
                        <input
                          type="radio"
                          name="notify"
                          value={v}
                          checked={draft.notify === v}
                          onChange={() => setDraft({ ...draft, notify: v })}
                        />
                        <span>
                          <b>{t}</b>
                          <small>{d}</small>
                        </span>
                      </label>
                    ))}
                    <p className="muted">
                      {user.email
                        ? "Adres: " + user.email
                        : "Kayıtlı e-posta adresin yok; adresini sistem yöneticisi ekler."}
                    </p>
                  </fieldset>
                )}
                {modal.type === "prefs" && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      open("leave", {
                        userId: user.id,
                        from: state?.settings?.leaves?.[user.id]?.from || "",
                        to: state?.settings?.leaves?.[user.id]?.to || "",
                      })
                    }
                  >
                    İzin tarihlerimi gir
                  </button>
                )}
                {modal.type === "leave" && (
                  <>
                    <p>
                      <b>{who(draft.userId)}</b>
                    </p>
                    <div className="two-col">
                      <Field label="İlk gün">
                        <input
                          type="date"
                          value={draft.from}
                          onChange={(e) =>
                            setDraft({ ...draft, from: e.target.value })
                          }
                        />
                      </Field>
                      <Field label="Son gün">
                        <input
                          type="date"
                          min={draft.from || undefined}
                          value={draft.to}
                          onChange={(e) =>
                            setDraft({ ...draft, to: e.target.value })
                          }
                        />
                      </Field>
                    </div>
                    <div className="info-strip">
                      {state?.settings?.leaveMode === "manager"
                        ? "İzin boyunca üzerindeki ve yeni gelen öneriler müdürüne geçer. Dönünce yeni öneriler yeniden kendisine gelir."
                        : "Öneriler izin boyunca kendisinde bekler; öneren kişi izin tarihlerini görür."}{" "}
                      İznin nedeni yazılmaz. Silmek için iki tarihi de boş bırak.
                    </div>
                  </>
                )}
                {modal.type === "mergeOperation" && (
                  <>
                    <div className="warning">
                      <AlertCircle size={18} />
                      <span>
                        <b>{draft.from}</b> listeden kalkar ve{" "}
                        {
                          proposals.filter(
                            (x) =>
                              x.operation === draft.from &&
                              !CLOSED.includes(x.status),
                          ).length
                        }{" "}
                        açık öneri taşınır. Kapanmış öneriler eski bölüm adıyla
                        kalır. Sonradan Kullanıcılar → Devir geçmişi'nden geri alınabilir.
                      </span>
                    </div>
                    <p className="muted">
                      İki bölüm tek bölüm olduğunda ya da bir bölüm kapandığında kullanılır. Yanlış eklenen, hiç önerisi olmayan bölümü
                      Tanımlar → Bölümler'den silebilirsin.
                    </p>
                    <Field label="Açık öneriler hangi bölüme geçsin? *">
                      <select
                        required
                        value={draft.to}
                        onChange={(e) =>
                          setDraft({ ...draft, to: e.target.value })
                        }
                      >
                        <option value="" disabled>
                          Bölüm seç
                        </option>
                        {state?.operations
                          .filter((x) => x !== draft.from)
                          .map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                      </select>
                    </Field>
                    {draft.to && (
                      <dl className="score-context" aria-label="Birleştirince ne olur">
                        <div>
                          <dt>Listeden kalkan</dt>
                          <dd>{draft.from}</dd>
                        </div>
                        <div>
                          <dt>Açık önerilerin yeni bölümü</dt>
                          <dd>{draft.to}</dd>
                        </div>
                        <div>
                          <dt>Yeni bölüm sorumlusu</dt>
                          <dd>{who(state?.matrix.find((r) => r.operation === draft.to)?.operationOwner || "")}</dd>
                        </div>
                      </dl>
                    )}
                  </>
                )}
                {modal.type === "prefs" && edition === "ai" && <McpAccess />}
                {modal.type === "duplicate" && (
                  <>
                    <div className="info-strip">
                      Bu öneri <b>{draft.of}</b> · {draft.ofTitle} ile aynı konu
                      olarak işaretlenecek ve “Mükerrer öneri” nedeniyle
                      sonuçlanacak. İki kayıt birbirine bağlanır; öneren kişi
                      açıklamanı görür.
                    </div>
                    <Field label="Öneri sahibine açıklama *">
                      <textarea
                        rows={3}
                        required
                        minLength={MIN_METIN}
                        value={draft.reason}
                        onChange={(e) =>
                          setDraft({ ...draft, reason: e.target.value })
                        }
                        placeholder="Örn. Aynı konu KZ-2026-0073 ile değerlendiriliyor; ilerlemeyi oradan takip edebilirsin."
                      />
                    </Field>
                  </>
                )}
                {modal.type === "undoTransfer" && (
                  <div className="info-strip">
                    Devirle değişen kayıtlar önceki sorumlularına döner.
                    Devirden sonra başka biri tarafından değiştirilmiş kayıtlar
                    atlanır ve olduğu gibi kalır. Her kayda “Devir geri alındı”
                    notu düşülür.
                  </div>
                )}
                {modal.type === "actionDone" && (
                  <>
                    <fieldset className="choice-list">
                      <legend>
                        <b>{draft.title}</b> · aksiyon yapıldı mı? *
                      </legend>
                      {[
                        ["Tamamlandı", "Yapıldı", "Aksiyon uygulandı."],
                        [
                          "Yapılamadı",
                          "Yapılamadı",
                          "Bir nedenle uygulanamadı; nedeni yazılır.",
                        ],
                      ].map(([v, t, d]) => (
                        <label key={v} className="choice">
                          <input
                            type="radio"
                            name="action-outcome"
                            required
                            value={v}
                            checked={draft.status === v}
                            onChange={() => setDraft({ ...draft, status: v })}
                          />
                          <span>
                            <b>{t}</b>
                            <small>{d}</small>
                          </span>
                        </label>
                      ))}
                    </fieldset>
                    {draft.status === "Yapılamadı" && (
                      <Field label="Neden yapılamadı? *">
                        <textarea
                          rows={2}
                          required
                          minLength={MIN_METIN}
                          maxLength={1000}
                          value={draft.reason || ""}
                          onChange={(e) =>
                            setDraft({ ...draft, reason: e.target.value })
                          }
                          placeholder="Örn. Bütçe onayı çıkmadı; yeni yıl bütçesine aktarıldı."
                        />
                      </Field>
                    )}
                    {draft.status !== "Yapılamadı" && (
                      <Field
                        label="Sonuç / kanıt"
                        hint="Ne yapıldı, sonuç ne oldu? Fotoğraf yerine kısa not; isteğe bağlı ama kazanç değerlendirmesini kolaylaştırır."
                      >
                        <textarea
                          rows={3}
                          maxLength={1000}
                          value={draft.evidence || ""}
                          onChange={(e) =>
                            setDraft({ ...draft, evidence: e.target.value })
                          }
                          placeholder="Örn. Zemin işaretlemesi yapıldı, 1 haftalık ölçümde bekleme 20 dk'dan 8 dk'ya indi."
                        />
                      </Field>
                    )}
                    <p className="task-note">
                      {(() => {
                        const p = state?.proposals.find((x) => x.id === detail);
                        const acik = (p?.actions || []).filter(
                          (x) => !actionClosed(x),
                        ).length;
                        const kazanc = who(
                          state?.matrix.find((r) => r.operation === p?.operation)
                            ?.gain || "",
                        );
                        return acik === 1
                          ? `Bu son açık aksiyon. Kapanınca öneri kazanç girişine geçer: kazancı ${kazanc} hesaplayıp girer, sonra bölüm sorumlusu ve müdürü onaylar.`
                          : `Açık ${acik - 1} aksiyon daha var; hepsi kapanınca öneri kazanç girişine geçer (${kazanc}).`;
                      })()}
                    </p>
                  </>
                )}
                {modal.type === "actionReopen" && (
                  <>
                    <div className="info-strip">
                      {draft.was === "Kazanç girişi"
                        ? `“${draft.title}” yeniden açılırsa öneri Uygulamada aşamasına döner; bekleyen kazanç girişi işi aksiyon yeniden kapanana kadar durur.`
                        : `“${draft.title}” yeniden açılır; aksiyon sahibi işi tekrar kapatana kadar açık kalır.`}
                    </div>
                    <Field label="Neden yeniden açıyorsun? *">
                      <textarea
                        rows={2}
                        required
                        minLength={MIN_METIN}
                        maxLength={1000}
                        value={draft.reason || ""}
                        onChange={(e) =>
                          setDraft({ ...draft, reason: e.target.value })
                        }
                        placeholder="Örn. Etiketler yanlış ölçüde basılmış, yeniden basılacak."
                      />
                    </Field>
                    <p className="task-note">
                      Neden önerinin geçmişine yazılır; önceki sonuç notu da
                      geçmişte kalır.
                    </p>
                  </>
                )}
                {modal.type === "finish" && (
                  <>
                    <div className="info-strip">
                      Öneri kazanç adımına gitmez; nedeniyle “Uygulanamadı”
                      olarak kapanır. Öneren bilgilendirilir.
                    </div>
                    {draft.outcome === "notImplemented" && (
                      <>
                        <Field label="Uygulanamama nedeni *">
                          <select
                            required
                            value={draft.reasonCode}
                            onChange={(e) =>
                              setDraft({ ...draft, reasonCode: e.target.value })
                            }
                          >
                            <option value="">Seç…</option>
                            {activeNames(state, "notImplementedReasons").map(
                              (x) => (
                                <option key={x}>{x}</option>
                              ),
                            )}
                          </select>
                        </Field>
                        <Field label="Açıklama (öneren görür) *">
                          <textarea
                            rows={3}
                            required
                            minLength={MIN_METIN}
                            maxLength={1000}
                            value={draft.reason}
                            onChange={(e) =>
                              setDraft({ ...draft, reason: e.target.value })
                            }
                            placeholder="Örn. Yatırım bütçesi 2027'ye kaldı; konu yeniden değerlendirilecek."
                          />
                        </Field>
                      </>
                    )}
                  </>
                )}
                {modal.type === "editWork" && (
                  <Field label="Değişiklik gerekçesi *">
                    <textarea
                      required
                      minLength={MIN_METIN}
                      rows={2}
                      value={draft.reason}
                      onChange={(e) =>
                        setDraft({ ...draft, reason: e.target.value })
                      }
                    />
                  </Field>
                )}
                {modal.type === "gainCheck" && p?.gain && (
                  <>
                    <div className="info-strip">
                      Onaylanan kazanç: {money(p.gain.amount)} · {p.gain.period}.
                      Kontrol yalnız sonucu yazar; onaylı kazanç, puan ve ödül
                      değişmez.
                    </div>
                    <div className="two-col">
                      <Field label="Kazanç bugün ne durumda? *">
                        <select
                          required
                          value={draft.result}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              result: e.target.value,
                              amount:
                                e.target.value === "Sürüyor"
                                  ? p.gain.amount
                                  : e.target.value === "Kayboldu"
                                    ? 0
                                    : "",
                            })
                          }
                        >
                          <option value="">Seçin</option>
                          {GAIN_CHECK_RESULTS.map((x) => (
                            <option key={x} value={x}>
                              {x}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field
                        label="Bugün ölçülen tutar (₺) *"
                        hint="Onaylanan kazançla aynı dönem için yazın."
                      >
                        <TutarKutusu
                          required
                          disabled={!draft.result || draft.result === "Kayboldu"}
                          value={draft.amount}
                          onChange={(v) => setDraft({ ...draft, amount: v })}
                        />
                      </Field>
                    </div>
                    <Field label="Nasıl ölçtün? *">
                      <textarea
                        required
                        minLength={MIN_METIN}
                        maxLength={1000}
                        rows={3}
                        value={draft.note}
                        placeholder="Örn. Son 30 günün toplama süresi raporuna bakıldı."
                        onChange={(e) =>
                          setDraft({ ...draft, note: e.target.value })
                        }
                      />
                    </Field>
                  </>
                )}
                {["gain", "gainEdit"].includes(modal.type) && (
                  <>
                    <Field label="Kazanç türü">
                      <select
                        value={draft.type}
                        onChange={(e) => setDraft({ ...draft, type: e.target.value })}
                      >
                        {/* Düzeltilen kazancın türü pasife alınmışsa yine görünsün. */}
                        {[...new Set([...activeNames(state, "gainTypes"), draft.type])].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </Field>
                    {parasal(draft) ? (
                      <>
                        <div className="two-col">
                          <Field label={"Kazanç tutarı (" + currency() + ") *"}>
                            <TutarKutusu
                              required
                              value={draft.amount}
                              onChange={(v) => setDraft({ ...draft, amount: v })}
                            />
                          </Field>
                          <Field label="Hesaplama dönemi">
                            <select
                              value={draft.period}
                              onChange={(e) => setDraft({ ...draft, period: e.target.value })}
                            >
                              {["Tek seferlik", "Aylık", "Yıllık"].map((x) => (
                                <option key={x}>{x}</option>
                              ))}
                            </select>
                          </Field>
                        </div>
                        <fieldset className="radio-group maliyet-kalemleri">
                          <legend>{"Uygulama maliyeti (" + currency() + ")"}</legend>
                          <div className="two-col">
                            {MALIYET_KALEMLERI.map(([k, ad]) => (
                              <Field label={ad} key={k}>
                                <TutarKutusu
                                  placeholder="0"
                                  value={draft.costItems?.[k] ?? ""}
                                  onChange={(v) =>
                                    setDraft({ ...draft, costItems: { ...draft.costItems, [k]: v } })
                                  }
                                />
                              </Field>
                            ))}
                          </div>
                          <p className="muted">
                            {"Toplam maliyet: " + money(maliyetToplami(draft.costItems))}
                            {Number(draft.amount) > 0 && " · İlk yıl net: " + money(taslakNet(draft))}
                          </p>
                        </fieldset>
                        {Number(draft.amount) > 0 && taslakNet(draft) < 0 && (
                          <div className="warning">
                            <AlertCircle size={18} />
                            <span>Maliyet ilk yılın kazancından büyük. Tutarları kontrol et; doğruysa kaydedebilirsin.</span>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="info-strip">Parasal kazanç yok: tutar ve maliyet sorulmaz, kısa bir açıklama yeter.</div>
                    )}
                    <Field label={parasal(draft) ? "Hesaplama açıklaması *" : "Ne iyileşti? *"}>
                      <textarea
                        required
                        minLength={MIN_METIN}
                        rows={parasal(draft) ? 4 : 3}
                        value={draft.explanation}
                        onChange={(e) => setDraft({ ...draft, explanation: e.target.value })}
                      />
                    </Field>
                    {modal.type === "gainEdit" ? (
                      <Field label="Neden değiştiriyorsun? *" hint="Kazancı giren kişiye bu gerekçeyle haber gider. Eski tutar geçmişte kalır.">
                        <textarea
                          required
                          minLength={MIN_METIN}
                          rows={2}
                          value={draft.reason}
                          onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
                        />
                      </Field>
                    ) : (
                      <div className="info-strip">
                        Müdür onayı:{" "}
                        {who(users.find((x) => x.id === p?.evaluator)?.manager || "")}{" "}
                        · Onaydan sonra puanlamaya geçer.
                      </div>
                    )}
                  </>
                )}
                {modal.type === "score" && (
                  <>
                    {p?.gain && (
                      <dl className="score-context" aria-label="Puanlanan önerinin kazancı">
                        <div>
                          <dt>Kazanç</dt>
                          <dd>
                            {parasal(p.gain)
                              ? money(p.gain.amount) + " · " + p.gain.period
                              : p.gain.type + " iyileştirmesi"}
                          </dd>
                        </div>
                        {parasal(p.gain) && (
                          <div>
                            <dt>İlk yıl net kazanç</dt>
                            <dd>{money(gainFigures(p.gain).net)}</dd>
                          </div>
                        )}
                        <div>
                          <dt>Yaygınlaştırma</dt>
                          <dd>{yaygMetni(p) || "Bölüm sorumlusu bilgi girmedi"}</dd>
                        </div>
                      </dl>
                    )}
                    <div className="info-strip">
                      {scoringOf(state).criteria.length} ölçüt; her ölçütte bir
                      basamak seçin. Toplam puan basamak puanlarının toplamıdır
                      (en çok 100) ve puan sınıfını belirler. Tablo
                      Tanımlar'dan değiştirilir; verilen puan o anki
                      tabloyla saklanır.
                    </div>
                    {scoringOf(state).criteria.map((c, i) => (
                      <Field
                        label={c.name + " · en çok " + c.max + " puan"}
                        hint={c.description}
                        key={c.id}
                      >
                        <div
                          className="score-options score-levels-pick"
                          role="group"
                          aria-label={c.name}
                        >
                          {c.levels.map((l, k) => (
                            <button
                              type="button"
                              key={k}
                              aria-pressed={draft.values[i] === k + 1}
                              className={
                                draft.values[i] === k + 1 ? "selected" : ""
                              }
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  values: draft.values.map(
                                    (v: number, j: number) =>
                                      j === i ? k + 1 : v,
                                  ),
                                })
                              }
                            >
                              <b>{l.points}</b>
                              <small>{l.label}</small>
                            </button>
                          ))}
                        </div>
                      </Field>
                    ))}
                    <div className="score-card">
                      <span>
                        Toplam puan
                        {draft.values.every((v: number) => v > 0) && (
                          <span className="status-chip grade-chip">
                            Sınıf{" "}
                            {gradeOf(
                              scoreTotal(draft.values, scoringOf(state)),
                              scoringOf(state).grades,
                            )}
                          </span>
                        )}
                      </span>
                      <strong>
                        {draft.values.every((v: number) => v > 0)
                          ? scoreTotal(draft.values, scoringOf(state))
                          : "—"}
                        <small>/100</small>
                      </strong>
                    </div>
                    {(() => {
                      // Ödül önizlemesi: puan kaydedilince uygulanacak kural (İK yine onaylar).
                      const rs = state?.settings?.rewards;
                      const target = state?.proposals.find(
                        (x) => x.id === detail,
                      );
                      if (!rs?.enabled || !target) return null;
                      if (!draft.values.every((v: number) => v > 0))
                        return (
                          <p className="muted reward-preview">
                            Her ölçütte basamak seçince toplam, sınıf ve ödül
                            önerisi görünür.
                          </p>
                        );
                      const total = scoreTotal(draft.values, scoringOf(state));
                      const { rule } = pickRule(
                        {
                          score: { total, valid: true, table: 2 },
                          gain: target.gain,
                        } as any,
                        rs,
                        scoringOf(state).grades,
                      );
                      return (
                        <p className="muted reward-preview">
                          {rule
                            ? rule.kind === "gift"
                              ? `Bu puanla ödül önerisi: ${rule.label}. Ödül sorumlusu (İK) onaylar.`
                              : "Bu puanla ödül önerisi: " +
                                rule.label +
                                " (" +
                                rewardText(rule.kind, rule.value, rule.label) +
                                "). Ödül sorumlusu (İK) onaylar."
                            : "Bu puanla ödül kuralı uygulanmaz."}
                        </p>
                      );
                    })()}
                  </>
                )}
                {modal.type === "matrix" && (
                  <>
                    <p className="muted">{draft.operation}</p>
                    <Field
                      label="Bağlı müdürlük"
                      hint="Bu müdürlüğün müdürü, bu bölümle ilgili tüm önerileri görür. Boş bırakılırsa bölüm sorumlusunun müdürlüğü kullanılır."
                    >
                      <select
                        value={draft.directorate || ""}
                        onChange={(e) =>
                          setDraft({ ...draft, directorate: e.target.value })
                        }
                      >
                        <option value="">
                          Otomatik (bölüm sorumlusunun müdürlüğü)
                        </option>
                        {[...new Set(users.map((u) => u.directorate))]
                          .sort((a, b) => a.localeCompare(b, "tr"))
                          .map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                      </select>
                    </Field>
                    {[
                      ["pre", "Ön değerlendirme"],
                      [
                        "operationOwner",
                        "Bölüm sorumlusu (değerlendirme ve uygulama)",
                      ],
                      ["gain", "Kazanç girişi"],
                      ["score", "Puanlama"],
                    ].map(([key, label]) => (
                      <Field
                        key={key}
                        label={label}
                        hint={
                          key === "gain"
                            ? "Genelde bölüm sorumlusuyla aynı kişidir: öneriyi değerlendiren kazancı da hesaplar, müdürü onaylar. Kazancı başka bir birim (ör. finans) hesaplıyorsa değiştir."
                            : undefined
                        }
                      >
                        {userSelect(draft[key], (v) =>
                          setDraft({
                            ...draft,
                            [key]: v,
                            // Kazanç girişi bölüm sorumlusuyla aynıysa sorumlu değişince birlikte değişir.
                            ...(key === "operationOwner" &&
                            draft.gain === draft.operationOwner
                              ? { gain: v }
                              : {}),
                          }),
                        )}
                      </Field>
                    ))}
                    {(() => {
                      const r = state?.matrix.find(
                        (r) => r.operation === draft.operation,
                      );
                      const keys: any = {
                        [STAGES[0]]: "pre",
                        [STAGES[1]]: "operationOwner",
                        [STAGES[2]]: "operationOwner",
                        [STAGES[3]]: "operationOwner",
                        [STAGES[4]]: "gain",
                        ["Kazanç düzeltmesi bekliyor"]: "gain",
                        [STAGES[6]]: "score",
                      };
                      const affected = proposals.filter(
                        (p) =>
                          p.operation === draft.operation &&
                          keys[p.status] &&
                          r?.[keys[p.status]] !== draft[keys[p.status]],
                      );
                      return affected.length > 0 ? (
                        <div className="transfer-question">
                          <h3>
                            {draft.transfer
                              ? affected.length + " açık iş yeni sorumluya geçecek"
                              : affected.filter((p) => p.owner).length + " açık iş şimdiki sorumluda kalacak"}
                          </h3>
                          <p>
                            Mevcut işler de yeni sorumlulara devredilsin mi?
                          </p>
                          {affected.some((p) => !p.owner) && (
                            <p className="muted">
                              {affected.filter((p) => !p.owner).length} öneri sorumlu bekliyor; kaydedince kendiliğinden yeni sorumluya geçer.
                            </p>
                          )}
                          <label>
                            <input
                              type="radio"
                              name="transfer"
                              checked={draft.transfer === true}
                              onChange={() =>
                                setDraft({ ...draft, transfer: true })
                              }
                            />{" "}
                            Evet, mevcut işleri de devret
                          </label>
                          <label>
                            <input
                              type="radio"
                              name="transfer"
                              checked={draft.transfer === false}
                              onChange={() =>
                                setDraft({ ...draft, transfer: false })
                              }
                            />{" "}
                            Hayır, yalnızca yeni atamalarda uygula
                          </label>
                          <details>
                            <summary>İşleri gör</summary>
                            {affected.map((p) => (
                              <div key={p.id}>
                                {p.id} · {p.title} ·{" "}
                                {draft.transfer || !p.owner ? (
                                  <b>{who(draft[keys[p.status]])}</b>
                                ) : (
                                  <>{who(p.owner)} (şimdiki sorumluda kalır)</>
                                )}
                              </div>
                            ))}
                          </details>
                        </div>
                      ) : (
                        <p className="muted">
                          Mevcut açık işleri etkileyen bir değişiklik yok.
                        </p>
                      );
                    })()}
                  </>
                )}
                {["unit", "operation"].includes(modal.type) && (
                  <Field
                    label={modal.type === "unit" ? "Birim adı" : "Bölüm adı"}
                  >
                    <input
                      required
                      minLength={2}
                      value={draft[modal.type]}
                      onChange={(e) =>
                        setDraft({ ...draft, [modal.type]: e.target.value })
                      }
                    />
                  </Field>
                )}
                {modal.type === "user" && (
                  <>
                    <div className="two-col">
                      <Field label="Ad soyad *">
                        <input
                          required
                          value={draft.name}
                          onChange={(e) =>
                            setDraft({ ...draft, name: e.target.value })
                          }
                        />
                      </Field>
                      <Field label="Kullanıcı adı *" hint="En az 3 karakter: küçük harf, rakam, nokta, tire. Türkçe harf ve boşluk olmaz.">
                        <input
                          required
                          title="En az 3 karakter: küçük harf, rakam, nokta, tire"
                          pattern="[a-z0-9._\-]{3,40}"
                          value={draft.username}
                          onChange={(e) =>
                            setDraft({ ...draft, username: e.target.value })
                          }
                        />
                      </Field>
                    </div>
                    <Field
                      label="E-posta"
                      hint="Bildirimler bu adrese gider. Boş bırakılırsa e-posta gönderilmez."
                    >
                      <input
                        type="email"
                        autoComplete="off"
                        value={draft.email || ""}
                        onChange={(e) =>
                          setDraft({ ...draft, email: e.target.value })
                        }
                      />
                    </Field>
                    <Field label="Rol">
                      <select
                        value={draft.role}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            role: e.target.value,
                            // Rol türü değişince birim seçimi sıfırlanır (departman ↔ direktörlük/genel müdürlük).
                            ...(["director", "gm"].includes(e.target.value) !==
                            ["director", "gm"].includes(draft.role)
                              ? { department: "", directorate: "" }
                              : {}),
                          })
                        }
                      >
                        {Object.entries(ROLES)
                          .filter(
                            ([v]) =>
                              (v !== "director" ||
                                org.levels.division ||
                                draft.role === v) &&
                              (v !== "gm" ||
                                org.levels.group ||
                                draft.role === v),
                          )
                          .map(([v, t]) => (
                            <option key={v} value={v}>
                              {String(t)}
                            </option>
                          ))}
                      </select>
                    </Field>
                    {draft.role === "director" || draft.role === "gm" ? (
                      <Field
                        label={
                          draft.role === "director"
                            ? "Direktörlük *"
                            : "Genel müdürlük *"
                        }
                      >
                        <select
                          required
                          value={draft.directorate || ""}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              directorate: e.target.value,
                              department: e.target.value,
                            })
                          }
                        >
                          <option value="">Seç…</option>
                          {(draft.role === "director"
                            ? org.divisions.map((d) => d.name)
                            : org.groups
                          ).map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </Field>
                    ) : (
                      <Field
                        label="Departman *"
                        hint={
                          draft.department
                            ? "Müdürlük: " +
                              (org.departments.find(
                                (d) => d.name === draft.department,
                              )?.directorate || "—")
                            : "Liste Tanımlar sayfasından yönetilir."
                        }
                      >
                        <select
                          required
                          value={draft.department || ""}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              department: e.target.value,
                              directorate:
                                org.departments.find(
                                  (d) => d.name === e.target.value,
                                )?.directorate || "",
                            })
                          }
                        >
                          <option value="">Seç…</option>
                          {org.departments
                            .slice()
                            .sort((a, b) => a.name.localeCompare(b.name, "tr"))
                            .map((d) => (
                              <option key={d.name} value={d.name}>
                                {d.name} · {d.directorate}
                              </option>
                            ))}
                        </select>
                      </Field>
                    )}
                    <div className="field">
                      <span>Yöneticisi</span>
                      <PersonPicker
                        users={sortedUsers}
                        value={draft.manager || ""}
                        exclude={draft.userId ? [draft.userId] : []}
                        label="Yönetici"
                        onChange={(v: string) =>
                          setDraft({ ...draft, manager: v })
                        }
                      />
                      <small>
                        Kazanç onayı ve pasif sorumlunun işlerinin
                        yönlendirilmesi için kullanılır.
                      </small>
                    </div>
                    <label className="checkbox-line">
                      <input
                        type="checkbox"
                        checked={draft.active}
                        onChange={(e) =>
                          setDraft({ ...draft, active: e.target.checked })
                        }
                      />{" "}
                      Hesap aktif
                    </label>
                    {draft.userId && !!draft.active && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() =>
                          open("leave", {
                            userId: draft.userId,
                            from: state?.settings?.leaves?.[draft.userId]?.from || "",
                            to: state?.settings?.leaves?.[draft.userId]?.to || "",
                          })
                        }
                      >
                        İzin tarihleri gir
                      </button>
                    )}
                    {draft.userId &&
                      !draft.active &&
                      (() => {
                        const w = workload(draft.userId);
                        return w.proposals + w.actions + w.matrix > 0 ? (
                          <div className="info-strip">
                            Bu kişinin üzerinde {w.proposals} açık öneri,{" "}
                            {w.actions} aksiyon ve {w.matrix} matris görevi var.
                            Kaydedince açık öneri ve aksiyonlar müdürüne, müdürü
                            yoksa sistem yöneticisine geçer; bölümüne gelen yeni
                            işler de müdürüne yönlenir. Matrise yeni sorumluyu
                            Atama matrisi sayfasından seç.
                          </div>
                        ) : null;
                      })()}
                  </>
                )}
                {modal.type === "withdraw" && (
                  <>
                    <div className="warning">
                      <Ban size={18} />
                      <span>
                        Öneri değerlendirmeden çıkar ve “İptal edildi” olarak kayıtta kalır.
                      </span>
                    </div>
                    <Field label="Neden (isteğe bağlı)">
                      <textarea
                        value={draft.reason}
                        rows={2}
                        maxLength={500}
                        placeholder="Örn. İki kez girmişim."
                        onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
                      />
                    </Field>
                  </>
                )}
                {modal.type === "editOwn" && (
                  <Field label="Başlık">
                    <input
                      required
                      minLength={MIN_METIN}
                      maxLength={200}
                      value={draft.title}
                      onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    />
                  </Field>
                )}
                {["resubmit", "editOwn"].includes(modal.type) && (
                  <>
                    <Field label="Mevcut durum">
                      <textarea
                        required
                        minLength={MIN_METIN}
                        value={draft.problem}
                        rows={4}
                        onChange={(e) =>
                          setDraft({ ...draft, problem: e.target.value })
                        }
                      />
                    </Field>
                    <Field label="Çözüm önerisi">
                      <textarea
                        required
                        minLength={MIN_METIN}
                        value={draft.solution}
                        rows={4}
                        onChange={(e) =>
                          setDraft({ ...draft, solution: e.target.value })
                        }
                      />
                    </Field>
                    {modal.type === "resubmit" && (() => {
                      const files: { name: string; data: string }[] =
                        draft.attachments || [];
                      const room = Math.min(
                        3,
                        MAX_REVISION_FILES - (p?.attachments.length || 0),
                      );
                      return (
                        <>
                          <div className="upload">
                            <span className="upload-icon">
                              <Paperclip size={23} />
                            </span>
                            <div>
                              <b>Fotoğraf veya belge ekle</b>
                              <small>
                                {room > 0
                                  ? "İsteğe bağlı · en fazla " +
                                    room +
                                    " dosya · öncekiler silinmez"
                                  : "Bu öneride ek sınırına ulaşıldı."}
                              </small>
                            </div>
                            <label className="secondary">
                              {files.length >= room
                                ? "Sınıra ulaşıldı"
                                : "Fotoğraf çek / dosya seç"}
                              <input
                                type="file"
                                multiple
                                hidden
                                disabled={files.length >= room}
                                accept="image/png,image/jpeg,image/webp,application/pdf"
                                onChange={async (e) => {
                                  const list = Array.from(e.target.files || []);
                                  e.target.value = "";
                                  setError("");
                                  try {
                                    const added: { name: string; data: string }[] = [];
                                    for (const f of list.slice(
                                      0,
                                      room - files.length,
                                    ))
                                      added.push({
                                        name: f.name,
                                        data: await prepareFile(f),
                                      });
                                    setDraft((d: any) => ({
                                      ...d,
                                      attachments: [
                                        ...(d.attachments || []),
                                        ...added,
                                      ].slice(0, room),
                                    }));
                                  } catch (err: any) {
                                    setError(
                                      err?.message ||
                                        "Dosya okunamadı. Başka bir dosya dene.",
                                    );
                                  }
                                }}
                              />
                            </label>
                          </div>
                          {files.map((a, i) => (
                            <div className="attachment" key={i}>
                              <FileText size={17} />
                              {a.name}
                              <button
                                type="button"
                                aria-label={a.name + " dosyasını kaldır"}
                                onClick={() =>
                                  setDraft({
                                    ...draft,
                                    attachments: files.filter(
                                      (_, j) => j !== i,
                                    ),
                                  })
                                }
                              >
                                <X size={15} />
                              </button>
                            </div>
                          ))}
                        </>
                      );
                    })()}
                  </>
                )}
                {modal.type === "process" && p && (
                  <>
                    <p className="process-context">
                      {p.id} · {p.title}
                    </p>
                    <div className="process-options">
                      {!CLOSED.includes(p.status) && (
                        <button
                          type="button"
                          onClick={() =>
                            open("transfer", { owner: "", reason: "" })
                          }
                        >
                          <span className="process-option-icon">
                            <Users size={21} />
                          </span>
                          <span>
                            <b>İşi devret</b>
                            <small>Mevcut işi başka bir sorumluya aktar.</small>
                          </span>
                          <ChevronRight size={18} />
                        </button>
                      )}
                      {p.status !== STAGES[0] && (
                        <button
                          type="button"
                          onClick={() =>
                            open("rollback", { target: STAGES[0], reason: "" })
                          }
                        >
                          <span className="process-option-icon">
                            <RotateCcw size={21} />
                          </span>
                          <span>
                            <b>Aşamaya geri al</b>
                            <small>
                              Geçmiş bir aşamayı seçerek yeniden başlat.
                            </small>
                          </span>
                          <ChevronRight size={18} />
                        </button>
                      )}
                      {!["Reddedildi", "İptal edildi"].includes(p.status) && (
                        <button
                          type="button"
                          className="process-option-danger"
                          onClick={() => open("cancel", { reason: "" })}
                        >
                          <span className="process-option-icon">
                            <Ban size={21} />
                          </span>
                          <span>
                            <b>Öneriyi iptal et</b>
                            <small>Gerekçe yazarak süreci sonlandır.</small>
                          </span>
                          <ChevronRight size={18} />
                        </button>
                      )}
                    </div>
                  </>
                )}
                {error && <div className="error" role="alert">{error}</div>}
              </div>
              <footer className="modal-footer">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setModal(null);
                    setError("");
                  }}
                >
                  {modal.type === "process" || modal.type === "tempPass" ? "Kapat" : "Vazgeç"}
                </button>
                {modal.type !== "process" && modal.type !== "tempPass" && (
                  <button
                    disabled={(busy && modal.type !== "cikis") || demodaKapali}
                    className={
                      ["cikis", "cancel", "withdraw", "reject", "deleteImported"].includes(
                        modal.type,
                      )
                        ? "danger"
                        : "primary"
                    }
                  >
                    {busy ? (
                      <LoaderCircle className="spin" size={17} />
                    ) : (
                      <Check size={17} />
                    )}{" "}
                    {(
                      {
                        matrix: "Kaydet ve uygula",
                        score: "Puanla ve tamamla",
                        accept: "Kabul et",
                        reports: "Kaydet",
                        reassign: "Devret",
                        actionDone: "Kaydet",
                        actionReopen: "Yeniden aç",
                        finish: "Sonucu kaydet",
                        undoTransfer: "Geri al",
                        cikis: "Yine de çık",
                        deleteImported: "Kalıcı olarak sil",
                        duplicate: "Mükerrer olarak işaretle",
                        prefs: "Kaydet",
                        resetPass: "Yeni geçici şifre oluştur",
                        reject: "Reddet",
                        revision: "Revizyon iste",
                        forward: "Yönlendir",
                        safety: "İSG'ye ilet",
                        safetyAck: "Kapat",
                        mergeOperation: "Birleştir",
                        transfer: "Devret",
                        bulkTransfer: "Devret",
                        rollback: "Geri al",
                        cancel: "İptal et",
                        withdraw: "Geri çek",
                        editOwn: "Kaydet",
                        gainReturn: "Düzeltmeye gönder",
                        gainCheck: "Sonucu kaydet",
                        addAction: "Aksiyonu ekle",
                        resubmit: "Tekrar gönder",
                      } as Record<string, string>
                    )[modal.type] || "Kaydet"}
                  </button>
                )}
              </footer>
            </form>
          </section>
        </div>
      )}
      {toast && (
        <div role="status" className={"toast" + (toastWarn ? " warn" : "") + (modal ? " ustte" : "")}>
          {toastWarn ? <AlertCircle size={19} /> : <CheckCircle2 size={19} />}
          {toast}
        </div>
      )}
    </div>
  );
  /** Tıklanınca o sütuna göre sıralayan başlık; aynı sütuna tekrar tıklamak yönü çevirir. */
  function sortHeader(key: string, label: string, second?: [string, string]) {
    // Birleşik sütunda iki sıralama düğmesi vardır; aria-sort hangisi etkinse onu söyler.
    const active = sortBy.key === key || sortBy.key === second?.[0];
    return (
      <th
        aria-sort={
          active ? (sortBy.dir === 1 ? "ascending" : "descending") : "none"
        }
      >
        {sortButton(key, label)}
        {second && <> / {sortButton(...second)}</>}
      </th>
    );
  }
  function sortButton(key: string, label: string) {
    const active = sortBy.key === key;
    return (
        <button
          type="button"
          className={"sort-button " + (active ? "active" : "")}
          onClick={() =>
            setSortBy({
              key,
              dir: active ? (-sortBy.dir as 1 | -1) : key === "wait" ? -1 : 1,
            })
          }
        >
          {label}
          <span aria-hidden="true">
            {active ? (sortBy.dir === 1 ? "▲" : "▼") : "↕"}
          </span>
        </button>
    );
  }
  function renderTable(items: Proposal[], selectable: boolean) {
    return (
      <>
        <div className="mobile-proposals">
          {items.map((item) => (
            <article className="mobile-proposal-card" key={item.id}>
              <div className="mobile-card-top">
                {selectable && canManage && selectableOf(item) && (
                  <input
                    type="checkbox"
                    aria-label={item.id + " seç"}
                    checked={selected.includes(item.id)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, item.id]
                          : selected.filter((x) => x !== item.id),
                      )
                    }
                  />
                )}
                <span>{item.id}</span>
                <Badge status={item.status} />
              </div>
              <button
                className="mobile-card-title"
                onClick={() => selectDetail(item.id)}
              >
                {item.title}
              </button>
              <div className="mobile-card-meta">
                <span>{item.operation}</span>
                <span>·</span>
                <span>{who(item.author)}</span>
                <span>·</span>
                {/* Kör test: "en yeni önce" sıralaması tarih görünmeden doğrulanamıyordu. */}
                <span className="card-date">{date(item.created)}</span>
              </div>
              {waiting(item).length > 0 && (
                <div className="mobile-card-wait">
                  <Clock size={14} />
                  {waiting(item).join(", ")} bekleniyor
                </div>
              )}
              <ReasonLine p={item} />
              <button
                className="mobile-card-action"
                onClick={() => openWork(item)}
              >
                <div>
                  <small>
                    {CLOSED.includes(item.status)
                      ? "Süreç kapalı"
                      : who(item.owner) + " · " + stageDays(item.stageAt) + " " + dayUnit()}
                    {overdueDays(item) > 0 && (
                      <b className="overdue">
                        {" "}
                        · {lateLabel(item)}
                      </b>
                    )}
                  </small>
                  <b>{nextStep(item, user?.id || "").title}</b>
                </div>
                <ArrowRight size={18} />
              </button>
            </article>
          ))}
          {!items.length && (
            <div className="empty">
              <Search />
              <h3>Öneri bulunamadı</h3>
              <p>
                Filtrelerini değiştirebilir veya yeni bir öneri verebilirsin.
              </p>
            </div>
          )}
        </div>
        <div className="table-scroll desktop-proposals">
          <table className="proposals-table">
            <thead>
              <tr>
                {selectable && canManage && (
                  <th className="check-cell">
                    <input
                      type="checkbox"
                      aria-label="Tüm açık işleri seç"
                      checked={
                        items.some(selectableOf) &&
                        items
                          .filter(selectableOf)
                          .every((p) => selected.includes(p.id))
                      }
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? items.filter(selectableOf).map((p) => p.id)
                            : [],
                        )
                      }
                    />
                  </th>
                )}
                {sortHeader("title", "Öneri")}
                {sortHeader("author", "Öneren / departman")}
                {/* 1280 pikselde "kimde kaldı" bilgisi sağda, ekranın dışında kalıyordu: durum ile sorumlu tek sütunda (IVM-06). */}
                {sortHeader("status", "Durum", ["owner", "Sorumlu"])}
                <th>Bekleyen birim</th>
                <th>
                  <span className="sr-only">İşlem</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => selectDetail(p.id)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") selectDetail(p.id);
                  }}
                >
                  {selectable && canManage && (
                    <td
                      className="check-cell"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        aria-label={p.id + " seç"}
                        type="checkbox"
                        disabled={!selectableOf(p)}
                        checked={selected.includes(p.id)}
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? [...selected, p.id]
                              : selected.filter((x) => x !== p.id),
                          )
                        }
                      />
                    </td>
                  )}
                  <td>
                    <small className="proposal-id">
                      {p.id} <span>· {p.operation} · {date(p.created)}</span>
                    </small>
                    <b className="proposal-title">{p.title}</b>
                  </td>
                  <td className="author-cell">
                    <span>{who(p.author)}</span>
                    <small>{p.department}</small>
                  </td>
                  <td>
                    <Badge status={p.status} />
                    {!CLOSED.includes(p.status) && (
                      <small className="stage-age">
                        <StageAge p={p} />
                      </small>
                    )}
                    {p.owner && (
                      <div className="person status-owner">
                        <Avatar small name={who(p.owner)} />
                        <span>{who(p.owner)}</span>
                      </div>
                    )}
                    <ReasonLine p={p} />
                  </td>
                  <td>
                    {waiting(p).length ? (
                      <div className="waiting-tags">
                        {supportWaits(p).map((w) => (
                          <span key={w.id} title={supportWaitText(w)}>
                            {w.unit}
                            {w.ticket ? " · " + w.ticket : ""}
                            {w.days !== undefined ? " · " + w.days + " g" : ""}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td>
                    <ChevronRight size={17} className="muted" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length && (
            <div className="empty">
              <Search />
              <h3>Bu görünümde öneri yok</h3>
              <p>Filtreleri değiştirebilir veya yeni öneri oluşturabilirsin.</p>
            </div>
          )}
        </div>
      </>
    );
  }
  async function submitModal(e: React.FormEvent) {
    e.preventDefault();
    if (modal.type === "process") return;
    if (modal.type === "tempPass") return setModal(null);
    if (modal.type === "cikis") {
      setModal(null);
      return void auth("logout");
    }
    if (modal.type === "prefs") {
      const r = await command(
        { action: "myPrefs", notify: draft.notify },
        true,
        "Bildirim tercihin kaydedildi.",
      );
      if (r && user) setUser({ ...user, notify: draft.notify });
      return;
    }
    if (modal.type === "deleteImported") {
      const r = await command(
        draft.batch
          ? { action: "deleteImported", batch: draft.batch }
          : {
              action: "deleteImported",
              ids: draft.items.map((p: any) => p.id),
            },
        true,
        (b: any) =>
          (b.id?.removed || 0) +
          " aktarılan öneri silindi" +
          (draft.batch ? "; aktarım geri alındı." : "."),
      );
      if (r) {
        setSelected([]);
        if (draft.items.some((p: any) => p.id === detail)) setDetail(null);
      }
      return;
    }
    if (modal.type === "bulkTransfer") {
      if (gonderiliyor.current === sahip) return;
      gonderiliyor.current = sahip;
      setBusy(true);
      let currentVersion = version;
      // Aynı toplu devirdeki kayıtlar tek seferde geri alınabilsin diye ortak bir kimlik taşır.
      const batch = crypto.randomUUID();
      let done = 0;
      try {
        for (const id of selected) {
          const r = await apiIstek("/api/command", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "transfer",
                id,
                ...draft,
                batch,
                version: currentVersion,
              }),
            }, sahip),
            b: any = await r.json();
          if (!r.ok) throw Error(b.error);
          currentVersion = b.version ?? currentVersion + 1;
          done++;
        }
        await refresh();
        setSelected([]);
        setModal(null);
        alert(
          done +
            " iş devredildi. Kullanıcılar sayfasındaki Devir geçmişi'nden geri alabilirsin.",
        );
      } catch (err: any) {
        if (!sahip.acik) return;
        await refresh();
        setError(done + " iş devredildi. " + hataMetni(err));
      } finally {
        if (gonderiliyor.current === sahip) gonderiliyor.current = null;
        if (sahip.acik) setBusy(false);
      }
      return;
    }
    // "Mükerrer öneri" nedeniyle ret, öneriyi eskisine bağlayan işlemdir (Mükerrer işaretle ile aynı).
    if (modal.type === "reject" && draft.reasonCode === "Mükerrer öneri") {
      const h = pencereyiHazirla(draft);
      if (!h) return;
      await command(
        { action: "duplicate", id: detail, of: String(draft.of || "").trim(), reason: draft.reason },
        true,
        "Öneri mükerrer olarak işaretlendi ve önceki öneriye bağlandı.",
        h.surum,
      );
      if (eskidi.current) pencereyiHazirla(draft);
      return;
    }
    const messages: Record<string, string> = {
      correct: "Bölüm ve alan düzeltildi.",
      spread: "Yaygınlaştırma kaydedildi.",
      gain: "Kazanç kaydedildi, onaya gitti.",
      gainEdit: "Kazanç değiştirildi; giren kişiye haber verildi. Şimdi onaylayabilirsin.",
      accept: "Öneri kabul edildi ve bir sonraki aşamaya geçti.",
      reports: "Pano rapor ayarları kaydedildi.",
      org: "Kurum adı güncellendi.",
      reassign: "İşler devredildi.",
      actionDone: "Aksiyon kapatıldı.",
      finish: "Öneri uygulanamadı olarak kapatıldı.",
      gainCheck: "Kazanç kontrolü kaydedildi.",
      undoTransfer: "Devir geri alındı.",
      duplicate:
        "Öneri mükerrer olarak işaretlendi ve önceki öneriye bağlandı.",
      prefs: "Bildirim tercihin kaydedildi.",
      resetPass: "Yeni geçici şifre oluşturuldu.",
      user: "Kullanıcı kaydedildi.",
      reject: "Öneri reddedildi. Öneren kişi gerekçeni görebilir.",
      revision: "Revizyon istendi. Öneri sahibine iletildi.",
      forward: "Öneri yönlendirildi.",
      safety: "Acil risk İSG'ye iletildi.",
      safetyAck: "Risk kapatıldı; bildiren kişiye haber verildi.",
      leave: "İzin tarihleri kaydedildi.",
      withdraw: "Önerin geri çekildi.",
      editOwn: "Önerin düzeltildi.",
      resubmit: "Önerin güncellendi ve tekrar değerlendirmeye gönderildi.",
    };
    const settingsAction: Record<string, string> = {
      actionDone: "actionUpdate",
      actionReopen: "actionUpdate",
      reports: "reportSettings",
      org: "orgSettings",
      reassign: "reassignUser",
      mergeOperation: "mergeOperation",
      leave: "leave",
      undoTransfer: "undoTransfer",
      prefs: "myPrefs",
      resetPass: "resetPassword",
    };
    const action = settingsAction[modal.type] || modal.type;
    const gonder = (veri: any, surum: number) => command(
      {
        ...veri,
        action,
        id:
          settingsAction[modal.type] &&
          !["actionDone", "actionReopen"].includes(modal.type)
            ? undefined
            : detail,
      },
      true,
      modal.type === "undoTransfer"
        ? (b: any) =>
            "Devir geri alındı: " +
            (b.id?.reverted ?? 0) +
            " kayıt eski sorumluya döndü" +
            (b.id?.skipped
              ? ", " + b.id.skipped + " kayıt sonradan değiştiği için atlandı."
              : ".")
        : modal.type === "reassign"
          ? (b: any) =>
              "Devredildi: " +
              (b.id?.proposals ?? 0) +
              " öneri, " +
              (b.id?.actions ?? 0) +
              " aksiyon, " +
              (b.id?.matrixSlots ?? 0) +
              " matris görevi. Devir geçmişinden geri alabilirsin."
          : modal.type === "actionDone" || modal.type === "actionReopen"
            ? (b: any) => {
                const st = b.id?.status,
                  kim = b.id?.owner ? who(b.id.owner) : "";
                if (modal.type === "actionReopen")
                  return draft.was === "Kazanç girişi"
                    ? "Aksiyon yeniden açıldı; öneri Uygulamada aşamasına döndü. Neden geçmişe yazıldı."
                    : "Aksiyon yeniden açıldı. Neden geçmişe yazıldı.";
                return st === "Kazanç girişi"
                  ? `Tüm aksiyonlar kapandı. Kazancı ${kim} girecek, sonra onaya gidecek.`
                  : messages.actionDone;
              }
          : modal.type === "leave"
            ? (b: any) =>
                "İzin tarihleri kaydedildi." +
                (b.id?.moved ? " " + b.id.moved + " açık iş " + (b.id.to || []).map(who).join(", ") + " kişisine geçti." : "")
          : modal.type === "matrix"
            ? (b: any) => (b.id?.havuzdan ? "Atama kaydedildi; bekleyen " + b.id.havuzdan + " öneri yeni sorumlusuna geçti." : "Atama matrisi kaydedildi.")
          : modal.type === "mergeOperation"
            ? (b: any) =>
                "Bölüm birleştirildi; " +
                (b.id?.moved ?? 0) +
                " açık öneri taşındı. Devir geçmişinden geri alınabilir."
          : modal.type === "user"
            ? (b: any) =>
                (b.released && b.released.proposals + b.released.actions > 0
                  ? "Kullanıcı pasife alındı; " +
                    b.released.proposals +
                    " öneri ve " +
                    b.released.actions +
                    " aksiyon üst sorumluya geçti."
                  : messages.user) +
                (b.ayniAdli?.length ? " " + cevir("Aynı adla açık başka hesap var: {0}. O kapatılmadı; aynı kişiyse onu da pasife al.", b.ayniAdli.join(", ")) : "")
            : messages[modal.type],
      surum,
    );
    let hazir = modal.type === "user" ? { veri: draft, surum: version } : pencereyiHazirla(draft);
    if (!hazir) return;
    let result: any = await gonder(hazir.veri, hazir.surum);
    // Ekran henüz yenilenmemişken gelen 409: güncel kayıtla bir kez daha bakılır, çakışma yoksa kendiliğinden gider.
    if (!result && eskidi.current && modal.type !== "user") {
      hazir = pencereyiHazirla(hazir.veri);
      if (!hazir) return;
      result = await gonder(hazir.veri, hazir.surum);
    }
    // Yeni kullanıcı ya da şifre sıfırlama: geçici şifre yalnız bu yanıtta gelir, bir kez gösterilir.
    if (result?.temp) open("tempPass", result.temp);
    if (result && modal.type === "operation")
      alert(
        "Bölüm eklendi. Sorumlularını Atama matrisi'nden gir; o zamana kadar gelen öneriler bekler.",
      );
  }
}
