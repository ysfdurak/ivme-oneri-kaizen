"use client";
// Tanımlar ekranının iki kaydetme yolu (kullanıcı kararı 29 Aralık 2026):
//  - useOtomatikKayit: listeler, lokasyon, kampanya, süre gibi tanımlar kendiliğinden kaydedilir, "Geri al" ile dönülür.
//  - useTaslak: puan tablosu, ödül ve organizasyon "Uygula" ile kaydedilir; yarım değer puanı ya da atamayı bozmasın.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, LoaderCircle, RotateCcw } from "lucide-react";
import { bosSatirsiz, kayittanSonra, ucluBirlestir } from "@/lib/pencere";
import { kayitGeldi, siradaKaydet } from "@/lib/sirada";
import { simdikiOturum } from "@/lib/istek";

/** Kaydedilirse yanıt, reddedilirse null, başka işlem sürdüğü için hiç gönderilmediyse undefined döner. */
type Kaydet<T> = (deger: T) => Promise<any>;
const js = (x: unknown) => JSON.stringify(x);
/** İşlem yanıtı işlendi ama ekran henüz çizilmemiş olabilir: kayıt değişene kadar (en çok yarım saniye) beklenir. */
const kayitGelsin = async (degisti: () => boolean) => {
  for (let i = 0; i < 20 && !degisti(); i++) await new Promise((r) => setTimeout(r, 25));
};

/** Yazı yazılan alanda her tuşta kayıt gitmez: yeniden adlandırma eski kayıtlara da yansıdığı için "Verimli" → "Verimlilik"
 * ara hâli bütün önerilere işlenirdi. Alandan çıkınca ya da Enter'a basınca kaydedilir. */
const yaziyor = (kap: HTMLElement | null) => {
  const e = document.activeElement as HTMLInputElement | null;
  return !!e && !!kap?.contains(e) && (e.tagName === "TEXTAREA" || (e.tagName === "INPUT" && !["checkbox", "radio", "button"].includes(e.type)));
};

/** Tanımlar'dan çıkıldığında kaydedilmemiş olanlar: dönünce ekranda durur ve kaydedilmediği yazar; sessizce yeniden gönderilmez, kişi
 * karar verir (1 Ocak 2027: kaydı başarısız olan madde ekrandan çıkınca kayboluyordu). yolda: çıkarken süren kaydın sonucu. */
type Bekleyen = { temel: string; deger: unknown; yolda: Promise<Sonuc> | null; devralindi?: boolean };
type Sonuc = { ok: boolean; giden: unknown; once: unknown };
const BEKLEYENLER = new Map<string, Bekleyen>();
/** Uygulanmamış taslaklar: başka ekrana gidip dönünce kaybolmaz (sayfa yenilenene kadar). */
const TASLAKLAR = new Map<string, { temel: string; deger: unknown }>();
/** Kaydedilmemiş yazı var mı: yalnız "ekle"ye basılıp boş bırakılan satır yazı sayılmaz. */
const yaziVar = (temel: unknown, deger: unknown) => js(bosSatirsiz(temel)) !== js(bosSatirsiz(deger));
// Tanımlar açık değilken de sekme kapanırsa uyarılır.
if (typeof window !== "undefined")
  window.addEventListener("beforeunload", (e) => {
    if ([...BEKLEYENLER.values(), ...TASLAKLAR.values()].some((x) => yaziVar(JSON.parse(x.temel), x.deger))) e.preventDefault();
  });
/** Açık ekrandaki kayıtların durumu: temiz, yolda (sonucu beklenir), kirli (kaydedilmedi). */
type KayitHali = "temiz" | "yolda" | "kirli";
const ACIK_KAYITLAR = new Set<() => KayitHali>();
function kayitHali(): KayitHali {
  const haller = [...[...ACIK_KAYITLAR].map((f) => f()), ...[...BEKLEYENLER.values()].map((x): KayitHali => (x.yolda ? "yolda" : yaziVar(JSON.parse(x.temel), x.deger) ? "kirli" : "temiz"))];
  if (haller.includes("yolda")) return "yolda";
  return haller.includes("kirli") || [...TASLAKLAR.values()].some((x) => yaziVar(JSON.parse(x.temel), x.deger)) ? "kirli" : "temiz";
}
/** Çıkıştan önce sorulur: kaydedilmemiş yazı kaldı mı? Yoldaki kaydın sonucu en çok `sure` kadar beklenir; bitmezse kalmış sayılır. */
export async function kaydedilmemisKaldi(sure = 3000): Promise<boolean> {
  const son = Date.now() + sure;
  while (kayitHali() === "yolda" && Date.now() < son) await new Promise((r) => setTimeout(r, 50));
  return kayitHali() !== "temiz";
}
/** Çıkış ve giriş: önceki oturumun kaydedilmemiş yazdıkları sonrakine gösterilmez, gönderilmez, uyarısı da çıkmaz. */
export function taslaklariBirak() {
  BEKLEYENLER.clear();
  TASLAKLAR.clear();
}

/** Elde olanı değiştirmenin tek yolu. Sunucudan gelenle birleşen liste hemen çizilmez; o arada basılan düğme ekrandaki eski listeyi
 * değiştirip yazıyor, öteki sekmenin eklediği "burada silinmiş" sayılıp sunucudan da siliniyordu (2 Ocak 2027).
 * cevir: eldekini dönüştürür ve dönüşümü çizilene kadar saklar. yaz: ekrandakinden türetilen değeri aynı dönüşümden geçirip yazar.
 * Eldekinin aslı son.current.deger'dir; çizim onu geri almaz. */
function useEldeki<T>(deger: T, ciz: (x: T) => void, sonRef: React.RefObject<{ deger: T }>) {
  const cizilmeyen = useRef<{ eski: T; yeni: T; f: (x: T) => T }[]>([]);
  useLayoutEffect(() => {
    if (deger === sonRef.current.deger) cizilmeyen.current = [];
  }, [deger, sonRef]);
  const cevir = useCallback(
    (f: (x: T) => T) => {
      const eski = sonRef.current.deger, yeni = f(eski);
      if (yeni !== eski) cizilmeyen.current.push({ eski, yeni, f });
      sonRef.current.deger = yeni;
      ciz(yeni);
      return yeni;
    },
    [ciz, sonRef],
  );
  const yaz = (x: T) => {
    let d = deger, y = x;
    for (const c of cizilmeyen.current)
      if (c.eski === d) {
        y = c.f(y);
        d = c.yeni;
      }
    sonRef.current.deger = y;
    ciz(y);
    return y;
  };
  return { cevir, yaz };
}

export function useOtomatikKayit<T>(anahtar: string, kayitli: T, gecerli: (x: T) => boolean, kaydet: Kaydet<T>) {
  /** Ekranın oturumu: kapandıysa bekleyen ve yeniden denenecek kayıt bırakılır. */
  const [sahip] = useState(simdikiOturum);
  const [sakli] = useState(() => {
    const b = BEKLEYENLER.get(anahtar);
    if (!b) return null;
    return b.yolda ? { b, temel: b.temel, deger: b.deger as T, cakisma: 0 } : { b, temel: js(kayitli), ...kayitGeldi<T>(JSON.parse(b.temel), b.deger as T, kayitli) };
  });
  const [deger, ciz] = useState<T>(sakli ? sakli.deger : kayitli);
  const [durum, setDurum] = useState<"" | "suruyor" | "tamam" | "hata">(sakli ? (sakli.b.yolda ? "suruyor" : "hata") : "");
  /** Geri alınacak kayıt: kaydımızdan önceki ve sonraki hâl. Geri al yalnız bu farkı ters çevirir; arada başkasının eklediği kalır. */
  const [onceki, setOnceki] = useState<{ once: T; sonra: T } | null>(null);
  const [cakisti, setCakisti] = useState(!!sakli?.cakisma);
  const [kapEl, kap] = useState<HTMLElement | null>(null);
  // Son hâller ref'te durur: zamanlayıcı ve ekrandan çıkış eski çizimin değerini kaydetmesin.
  const son = useRef({ deger, kayitli, gecerli, kaydet });
  useLayoutEffect(() => {
    son.current = { deger: son.current.deger, kayitli, gecerli, kaydet };
  });
  const { cevir, yaz: setDeger } = useEldeki(deger, ciz, son);
  /** Sunucuya giden değer: kimliği orada verilen yeni madde ya da düzeltilen boşluk yüzünden kayıt sonsuza dek "farklı" görünmesin. */
  const giden = useRef<string | null>(sakli ? js(sakli.deger) : null);
  const calisiyor = useRef(!!sakli?.b.yolda);
  /** Süren kaydın sonucu; ekrandan çıkılırsa dönen ekran bunu bekler. */
  const yolda = useRef<Promise<Sonuc> | null>(null);
  /** Ekrandan çıkıldı: kayıt artık yenilenmez, sonuç BEKLEYENLER'e işlenir. */
  const cikti = useRef<Bekleyen | null>(null);
  const yeniden = useRef<() => void>(() => {});
  const kayitliJs = js(kayitli);
  const temel = useRef(sakli ? sakli.temel : kayitliJs);

  const birlestir = useCallback(() => {
    const { deger: d, kayitli: k } = son.current;
    const t = JSON.parse(temel.current);
    if (kayitGeldi<T>(t, d, k).cakisma) setCakisti(true);
    cevir((x) => kayitGeldi<T>(t, x, k).deger);
    temel.current = js(k);
  }, [cevir]);

  useEffect(() => {
    // Sunucudaki kayıt değişti. Yerelde bekleyen düzenleme yoksa ekrana alınır; varsa ikisi birleşir: listenin tamamı gittiği
    // için eldeki eski liste öteki sekmenin eklediğini siliyordu (1 Ocak 2027).
    if (temel.current === kayitliJs) return;
    // Giden kaydın sonucu belli değilken karar verilmez: kabul edildiyse kayıt budur, reddedildiyse (409) dene() birleştirir.
    if (calisiyor.current) return;
    birlestir();
  }, [kayitliJs, birlestir]);

  /** Kaydın sonucunu ekrana işler. */
  const bitir = useCallback(
    async ({ ok, giden: gonderilen, once }: Sonuc) => {
      if (!sahip.acik) return;
      const c = cikti.current;
      if (c) {
        calisiyor.current = false;
        c.yolda = null;
        if (!ok || c.devralindi) return; // başarısız: BEKLEYENLER'de durur · devralındı: dönen ekran işler
        // Sunucu gönderileni kabul etti; bu ekran artık yenilenmediği için kayıtlı hâl odur. Sonradan yazılan varsa o da gider.
        c.temel = temel.current = js(gonderilen);
        son.current.kayitli = gonderilen as T;
        giden.current = null;
        if (js(son.current.deger) === c.temel) return void (BEKLEYENLER.get(anahtar) === c && BEKLEYENLER.delete(anahtar));
        yeniden.current();
        c.yolda = yolda.current;
        return;
      }
      if (!ok) {
        giden.current = null;
        if (js(son.current.kayitli) !== temel.current) birlestir();
        calisiyor.current = false;
        giden.current = js(son.current.deger); // kişi değiştirene ya da "Yeniden dene"ye basana kadar tekrar gitmez
        return setDurum("hata");
      }
      // Sunucu kaydı tamamlayabilir (yeni kampanyaya kimlik verir). Yeni kayıt çizilmeden karşılaştırılırsa ekrana eski kayıt dönüyor,
      // o da "değişiklik" sayılıp yeniden gidiyordu: aynı kampanya durmadan kaydediliyordu (1 Ocak 2027).
      await kayitGelsin(() => js(son.current.kayitli) !== temel.current);
      const k = son.current.kayitli;
      const sonuc = cevir((x) => kayittanSonra<T>(gonderilen as T, x, k));
      temel.current = js(son.current.kayitli);
      giden.current = null;
      calisiyor.current = false;
      setOnceki({ once: once as T, sonra: son.current.kayitli });
      setDurum("tamam");
      if (js(sonuc) !== temel.current) setTimeout(() => yeniden.current(), 0);
    },
    [anahtar, birlestir, cevir, sahip],
  );

  const dene = useCallback((): void => {
    if (!sahip.acik) return;
    if (!calisiyor.current && js(son.current.kayitli) !== temel.current) birlestir();
    let d = son.current.deger;
    const { kayitli: k, gecerli: g } = son.current;
    let once = k; // d'nin dayandığı kayıt
    if (calisiyor.current || js(d) === js(k) || js(d) === giden.current || !g(d)) return;
    calisiyor.current = true;
    giden.current = js(d);
    setDurum("suruyor");
    // Beklerken sunucudaki kayıt geldiyse eldeki onunla birleşir: eski liste değil birleşmiş hâli gider.
    // Birleşmiş hâl henüz geçerli değilse (ör. yarım satır) hiç gönderilmez; kişi tamamlayınca kendi sırasında gider.
    const hazir = () => {
      if (!sahip.acik) return false;
      // Ekrandan çıkıldıysa arkada birleştirilmez: dönen ekran çıkarken saklananı bilir, arkada eklenenleri silinmiş sayardı.
      if (cikti.current && js(son.current.kayitli) !== temel.current) return false;
      giden.current = null;
      if (js(son.current.kayitli) !== temel.current) birlestir();
      if (son.current.gecerli(son.current.deger)) d = son.current.deger;
      else if (js(son.current.kayitli) !== js(once)) return false;
      giden.current = js(d);
      once = son.current.kayitli;
      return true;
    };
    const yolla = () => siradaKaydet(() => son.current.kaydet(d), hazir);
    const calis = async (): Promise<Sonuc> => {
      let ok = await yolla();
      // Sunucu reddettiyse (ör. 409, liste yenilendi) kısa süre sonra bir kez daha denenir.
      if (!ok) {
        await new Promise((r) => setTimeout(r, 1500));
        ok = hazir() ? await yolla() : null;
      }
      return { ok: !!ok, giden: d, once };
    };
    const is = calis();
    yolda.current = is;
    void is.then(bitir);
  }, [birlestir, bitir, sahip]);

  useEffect(() => {
    yeniden.current = dene;
  }, [dene]);

  const degerJs = js(deger);
  useEffect(() => {
    if (degerJs === js(son.current.kayitli)) return;
    let t: ReturnType<typeof setTimeout>;
    const bak = () => {
      if (yaziyor(kapEl)) t = setTimeout(bak, 300);
      else dene();
    };
    t = setTimeout(bak, 500);
    return () => clearTimeout(t);
  }, [degerJs, dene, kapEl]);
  // Ekrandan çıkınca bekleyen değişiklik kaybolmaz: gönderilir, gönderilemeyen dönünceye kadar saklanır.
  useEffect(() => {
    // Çıkışta sorulunca sırası gelmemiş düzenleme hemen gönderilir; eksik ya da başarısız olan "kirli" kalır.
    const hal = (): KayitHali => {
      dene();
      return calisiyor.current ? "yolda" : yaziVar(son.current.kayitli, son.current.deger) ? "kirli" : "temiz";
    };
    ACIK_KAYITLAR.add(hal);
    const b = BEKLEYENLER.get(anahtar);
    if (b) {
      b.devralindi = true;
      BEKLEYENLER.delete(anahtar);
      yolda.current = b.yolda;
      void b.yolda?.then(bitir);
    }
    return () => {
      ACIK_KAYITLAR.delete(hal);
      if (!sahip.acik) return; // çıkış yapıldı
      dene();
      const { deger: d, kayitli: k } = son.current;
      if (!calisiyor.current && js(d) === js(k)) return;
      cikti.current = { temel: temel.current, deger: d, yolda: calisiyor.current ? yolda.current : null };
      BEKLEYENLER.set(anahtar, cikti.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ekrana gelince ve ekrandan çıkınca bir kez
  }, []);
  useEffect(() => {
    const uyar = (e: BeforeUnloadEvent) => {
      if (js(son.current.deger) !== js(son.current.kayitli) && son.current.gecerli(son.current.deger)) e.preventDefault();
    };
    window.addEventListener("beforeunload", uyar);
    return () => window.removeEventListener("beforeunload", uyar);
  }, []);

  const bekliyor = degerJs !== kayitliJs;
  const cubuk = (
    <KayitDurumu
      durum={bekliyor && !gecerli(deger) ? "eksik" : bekliyor && durum !== "suruyor" && durum !== "hata" ? "bekliyor" : !bekliyor && durum === "hata" ? "" : durum}
      geriAl={
        onceki !== null && !bekliyor && durum === "tamam"
          ? () => {
              const g = ucluBirlestir<T>(onceki.sonra, onceki.once, kayitli);
              setDeger(g.deger);
              if (g.cakisma) setCakisti(true);
              setOnceki(null);
            }
          : undefined
      }
      cakisti={cakisti}
      yeniden={() => {
        giden.current = null;
        dene();
      }}
    />
  );
  return { deger, setDeger, kap, cubuk };
}

function KayitDurumu({ durum, geriAl, yeniden, cakisti }: { durum: string; geriAl?: () => void; yeniden: () => void; cakisti: boolean }) {
  return (
    <span className="kayit-durumu" role="status">
      {durum === "suruyor" && (
        <>
          <LoaderCircle size={14} className="spin" /> Kaydediliyor…
        </>
      )}
      {durum === "bekliyor" && "Alandan çıkınca kaydedilir"}
      {durum === "eksik" && "Eksik ya da yinelenen ad var; tamamlanınca kaydedilir"}
      {durum === "tamam" && (
        <>
          <Check size={14} /> Kaydedildi
        </>
      )}
      {durum === "hata" && (
        <>
          Kaydedilemedi.{" "}
          <button type="button" className="text-button" onClick={yeniden}>
            Yeniden dene
          </button>
        </>
      )}
      {cakisti && <span className="warn-text">Aynı yeri başka bir sekme ya da kişi de değiştirdi; senin yazdığın kaydedilir. Listeyi kontrol et.</span>}
      {!durum && <span className="muted">Değişiklikler kendiliğinden kaydedilir</span>}
      {geriAl && (
        <button type="button" className="text-button" onClick={geriAl}>
          <RotateCcw size={14} /> Geri al
        </button>
      )}
    </span>
  );
}

export function useTaslak<T>(anahtar: string, kayitli: T, kaydet: Kaydet<T>) {
  const [sahip] = useState(simdikiOturum);
  const kayitliJs = js(kayitli);
  const [deger, ciz] = useState<T>(() => {
    const t = TASLAKLAR.get(anahtar);
    return !t ? kayitli : t.temel === kayitliJs ? (t.deger as T) : ucluBirlestir<T>(JSON.parse(t.temel), t.deger as T, kayitli).deger;
  });
  const [onceki, setOnceki] = useState<{ once: T; sonra: T } | null>(null);
  const [suruyor, setSuruyor] = useState(false);
  /** "Uygula" gönderilmedi ya da reddedildi: degisti = kaydı bu sırada başkası değiştirdi, mesgul = sıra gelmedi. */
  const [sorun, setSorun] = useState<"" | "degisti" | "mesgul">("");
  const temel = useRef(kayitliJs);
  const son = useRef({ deger, kayitli, kaydet });
  useLayoutEffect(() => {
    son.current = { deger: son.current.deger, kayitli, kaydet };
  });
  const { cevir, yaz } = useEldeki(deger, ciz, son);
  const gidiyor = useRef(false);
  useEffect(() => {
    const hal = (): KayitHali => (gidiyor.current ? "yolda" : "temiz"); // uygulanmamış taslak TASLAKLAR'dadır
    ACIK_KAYITLAR.add(hal);
    return () => void ACIK_KAYITLAR.delete(hal);
  }, []);
  /** Sunucudaki yeni kaydı taslağa işler. eldeki: kaydımız kabul edildi, gönderirken elde olan; yoksa kaydı başkası değiştirmiştir ve
   * uygulanmamış taslak silinmez, yeni kayıtla birleşir ("Uygulayınca değişecekler" farkı güncel kayda göre gösterir). */
  const isle = (eldeki?: T) => {
    const k = son.current.kayitli, t = JSON.parse(temel.current);
    const b = cevir((x) => (eldeki !== undefined ? kayittanSonra<T>(eldeki, x, k) : ucluBirlestir<T>(t, x, k).deger));
    temel.current = js(k);
    if (js(b) === temel.current) TASLAKLAR.delete(anahtar);
    else TASLAKLAR.set(anahtar, { temel: temel.current, deger: b });
  };
  useEffect(() => {
    // Kendi kaydımız yoldayken karar verilmez; gonder() sonucuna göre işler.
    if (temel.current !== kayitliJs && !gidiyor.current) isle();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız sunucudaki kayıt içerik olarak değişince
  }, [kayitliJs]);
  const setDeger = (x: T) => {
    const y = yaz(x);
    if (js(y) === temel.current) TASLAKLAR.delete(anahtar);
    else TASLAKLAR.set(anahtar, { temel: temel.current, deger: y });
  };
  const degisti = js(deger) !== kayitliJs;
  const uyarilir = degisti && yaziVar(kayitli, deger);
  useEffect(() => {
    if (!uyarilir) return;
    const uyar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", uyar);
    return () => window.removeEventListener("beforeunload", uyar);
  }, [uyarilir]);
  const gonder = async (x: T, geri: T | null) => {
    if (js(son.current.kayitli) !== temel.current) {
      // Yeni kayıt geldi ama ekranda henüz taslakla birleşmedi: basılan düğme eski hâle aittir.
      isle();
      return setSorun("degisti");
    }
    setSuruyor(true);
    setSorun("");
    const uygula = js(x) === js(son.current.deger); // geri almada gönderilen, elde olandan farklıdır
    const basildiginda = js(son.current.kayitli);
    const ayni = () => sahip.acik && js(son.current.kayitli) === basildiginda;
    let eldeki = x;
    gidiyor.current = true;
    // Yalnız basıldığında görülen kayıt hâlâ geçerliyse gider. Değiştiyse gönderilmez: kişi birleşmiş hâli görüp kendisi uygular.
    const ok = await siradaKaydet(() => {
      eldeki = uygula ? x : son.current.deger;
      return son.current.kaydet(x);
    }, ayni);
    if (!sahip.acik) return ok;
    if (ok) {
      TASLAKLAR.delete(anahtar); // bu arada başka ekrana geçildiyse dönünce eski taslak gelmesin
      await kayitGelsin(() => js(son.current.kayitli) !== temel.current);
      isle(eldeki);
    } else {
      if (js(son.current.kayitli) !== temel.current) isle();
      // Gelen kayıt yazılanın aynısıysa kaydımız yazılmış, yanıtı kaybolmuştur.
      if (!ayni()) setSorun(uygula && js(son.current.deger) === js(son.current.kayitli) ? "" : "degisti");
      else if (ok === undefined) setSorun("mesgul");
    }
    gidiyor.current = false;
    setSuruyor(false);
    if (ok) setOnceki(geri === null ? null : { once: geri, sonra: son.current.kayitli });
    return ok;
  };
  return {
    deger,
    setDeger,
    degisti,
    suruyor,
    sorun,
    // Birleşmiş hâl henüz çizilmediyse basılan düğme eski hâle aittir: gönderilmez, kişi yenisini görüp uygular.
    uygula: () => (js(deger) === js(son.current.deger) ? gonder(deger, kayitli) : setSorun("degisti")),
    vazgec: () => {
      setSorun("");
      setDeger(kayitli);
    },
    geriAl: onceki !== null && !degisti ? () => gonder(ucluBirlestir<T>(onceki.sonra, onceki.once, kayitli).deger, null) : undefined,
  };
}

/** "Uygula" panelinin altlığı: neyin değişeceğini yazar, onaylatır, geri aldırır. */
export function UygulaCubugu({
  t,
  farklar,
  engel,
  uyari,
  zorla,
  children,
}: {
  t: { degisti: boolean; suruyor: boolean; sorun: "" | "degisti" | "mesgul"; uygula: () => void; vazgec: () => void; geriAl?: () => void };
  farklar: string[];
  /** Kaydetmeyi durduran hata. */
  engel?: string;
  /** Kaydetmeyi durdurmayan ama okunması gereken sonuç. */
  uyari?: string;
  /** Değişiklik yokken de uygulanabilir (eski biçimden çevrilen tablo). */
  zorla?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="uygula-cubugu">
      {t.sorun === "degisti" && (
        <p className="warn-text" role="alert">
          Kaydedilmedi: bu sırada başka bir sekme ya da kişi de burayı değiştirdi. Yazdıkların duruyor ve onun değişikliğiyle birleşti; kontrol edip yeniden uygula.
        </p>
      )}
      {t.sorun === "mesgul" && (
        <p className="warn-text" role="alert">
          Kaydedilmedi: önceki kayıt hâlâ sürüyor. Biraz sonra yeniden uygula.
        </p>
      )}
      {t.degisti && (
        <div className="uygula-farklar" role="status">
          <b>Uygulayınca değişecekler</b>
          <ul>
            {farklar.slice(0, 12).map((f, i) => (
              <li key={i}>{f}</li>
            ))}
            {farklar.length > 12 && <li>{farklar.length - 12} değişiklik daha</li>}
          </ul>
          {uyari && <p className="warn-text">{uyari}</p>}
        </div>
      )}
      <div className="buttons">
        {children}
        <button type="button" className="primary" disabled={t.suruyor || (!t.degisti && !zorla) || !!engel} onClick={t.uygula}>
          {uyari ? "Yine de uygula" : "Uygula"}
        </button>
        {t.degisti && (
          <button type="button" className="secondary" onClick={t.vazgec}>
            Vazgeç
          </button>
        )}
        {t.geriAl && (
          <button type="button" className="text-button" disabled={t.suruyor} onClick={t.geriAl}>
            <RotateCcw size={14} /> Uygulananı geri al
          </button>
        )}
      </div>
    </div>
  );
}

/** İki sürüm arasındaki farkı okunur satırlara çevirir: eklenen, silinen ve değişen maddeler. */
export function listeFarki<T>(tur: string, eski: T[], yeni: T[], ad: (x: T) => string, anlat: (x: T) => string): string[] {
  const e = new Map(eski.map((x) => [ad(x), x])),
    y = new Map(yeni.map((x) => [ad(x), x]));
  return [
    ...[...y.keys()].filter((k) => !e.has(k)).map((k) => tur + " eklenecek: " + (k || "adsız")),
    ...[...e.keys()].filter((k) => !y.has(k)).map((k) => tur + " kalkacak: " + k),
    ...[...y.keys()].filter((k) => e.has(k) && anlat(e.get(k)!) !== anlat(y.get(k)!)).map((k) => k + ": " + anlat(e.get(k)!) + " → " + anlat(y.get(k)!)),
  ];
}
