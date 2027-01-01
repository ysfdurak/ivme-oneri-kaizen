/* Yeni öneri taslağı sekme başına saklanır (1 Ocak 2027). Tek anahtar varken ikinci sekmede yazılan öneri birincinin taslağını
 * siliyor, ikincisi gönderilince ilk taslak da gidiyordu. Kapanan sekmenin taslağı bir sonraki açılışta geri gelir. */
const SEKME = "ivme-sekme";
const onEk = (kisi: string) => "ivme-taslak-" + kisi;
const yeniKimlik = () => Math.random().toString(36).slice(2, 10);
const dolu = (t: any) => !!t && !!(t.title || t.problem || t.solution);

let kimlik = "";
let kanal: BroadcastChannel | null = null;
let duyulan = new Set<string>();
let sonYazilan: { k: string; metin: string } | null = null;
function kanalAc() {
  if (kanal || typeof BroadcastChannel !== "function") return;
  kanal = new BroadcastChannel(SEKME);
  kanal.onmessage = (e) => {
    if (e.data?.sor) kanal?.postMessage({ ben: kimlik });
    else if (e.data?.ben) duyulan.add(e.data.ben);
    // Bu sekme yoğunken yanıt yetişmedi, taslağı kapanmış sanılıp alındı: burada yazılan yerine konur.
    else if (e.data?.aldi && sonYazilan?.k === e.data.aldi) localStorage.setItem(sonYazilan!.k, sonYazilan!.metin);
  };
}
async function sor() {
  duyulan = new Set();
  kanal?.postMessage({ sor: 1 });
  await new Promise((r) => setTimeout(r, 200));
  return duyulan;
}
const oku = (k: string) => {
  try {
    const t = JSON.parse(localStorage.getItem(k) || "null");
    return dolu(t) ? t : null;
  } catch {
    return null;
  }
};
/** `_at` yalnız sıralama içindir, forma ve öneriyle sunucuya gitmez. */
const forma = ({ _at: _, ...t }: any) => {
  void _;
  return t;
};
const kimlikSakla = () => {
  try {
    sessionStorage.setItem(SEKME, kimlik);
  } catch {}
};

/** Bu sekmenin kendi taslağı, beklemeden: sayfa yenilenince form boş görünmemeli; boş forma yazılan ilk harf taslağın
 * üzerine kaydedilirdi. Öteki sekmelere sormak gereken iş taslakDevral'da, sonradan yapılır. */
export function taslakKendi(kisi: string): any {
  if (!kimlik) {
    try {
      kimlik = sessionStorage.getItem(SEKME) || "";
    } catch {}
    kimlik ||= yeniKimlik();
    kimlikSakla();
    // Yenilenen sayfanın eski hâli susar; geri tuşuyla dönülürse yeniden dinler.
    window.addEventListener("pagehide", () => {
      kanal?.close();
      kanal = null;
    });
    window.addEventListener("pageshow", kanalAc);
  }
  kanalAc();
  sonYazilan = null;
  const t = oku(onEk(kisi) + ":" + kimlik);
  return t && forma(t);
}

/** Sekme çoğaltıldıysa (oturum deposu da kopyalanır) bu sekmeye yeni kimlik verir. Kendi taslağı yoksa ve forma henüz
 * yazılmadıysa kapanmış bir sekmeden ya da eski sürümden kalan en yeni taslağı bu sekmeye alır ve döner. */
export async function taslakDevral(kisi: string): Promise<any> {
  let canli = await sor();
  // Aynı kimlik, kapanmakta olan eski sayfadan da gelebilir: bir kez daha sorulur.
  if (canli.has(kimlik)) {
    await new Promise((r) => setTimeout(r, 600));
    canli = await sor();
    if (canli.has(kimlik)) {
      const ortak = onEk(kisi) + ":" + kimlik;
      kimlik = yeniKimlik();
      kimlikSakla();
      if (sonYazilan) {
        sonYazilan.k = onEk(kisi) + ":" + kimlik;
        try {
          localStorage.setItem(sonYazilan.k, sonYazilan.metin);
        } catch {}
      }
      // Bu arada ortak yere yazılanın yerine asıl sekme kendi taslağını koyar.
      kanal?.postMessage({ aldi: ortak });
    }
  }
  try {
    if (sonYazilan) return null;
    const kalan = Object.keys(localStorage)
      .filter((k) => k === onEk(kisi) || (k.startsWith(onEk(kisi) + ":") && k !== onEk(kisi) + ":" + kimlik && !canli.has(k.slice(onEk(kisi).length + 1))))
      .map((k) => ({ k, t: oku(k) }))
      .filter((x) => x.t)
      .sort((a, b) => (b.t._at || 0) - (a.t._at || 0))[0];
    if (!kalan) return null;
    taslakYaz(kisi, kalan.t);
    localStorage.removeItem(kalan.k);
    kanal?.postMessage({ aldi: kalan.k });
    return forma(kalan.t);
  } catch {
    return null;
  }
}
let eksik = false;
/** Yazılan öneri cihazda bütünüyle saklanamadı (yer yok ya da depolama kapalı; ekler sığmadı): çıkışta sorulur. */
export const taslakEksik = () => eksik;
export function taslakYaz(kisi: string, form: any) {
  if (!kimlik) return;
  eksik = false;
  const k = onEk(kisi) + ":" + kimlik;
  sonYazilan = dolu(form) ? { k, metin: JSON.stringify({ ...form, _at: Date.now() }) } : null;
  try {
    if (!sonYazilan) localStorage.removeItem(k);
    else localStorage.setItem(k, sonYazilan.metin);
  } catch {
    eksik = !!sonYazilan;
    try {
      localStorage.setItem(k, JSON.stringify({ ...form, attachments: [], _at: Date.now() }));
    } catch {}
  }
}
