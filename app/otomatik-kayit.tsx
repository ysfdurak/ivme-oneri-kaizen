"use client";
// Tanımlar ekranının iki kaydetme yolu (kullanıcı kararı 29 Aralık 2026):
//  - useOtomatikKayit: listeler, lokasyon, kampanya, süre gibi tanımlar kendiliğinden kaydedilir, "Geri al" ile dönülür.
//  - useTaslak: puan tablosu, ödül ve organizasyon "Uygula" ile kaydedilir; yarım değer puanı ya da atamayı bozmasın.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, LoaderCircle, RotateCcw } from "lucide-react";
import { kayittanSonra, ucluBirlestir } from "@/lib/pencere";
import { siradaKaydet } from "@/lib/sirada";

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

export function useOtomatikKayit<T>(kayitli: T, gecerli: (x: T) => boolean, kaydet: Kaydet<T>) {
  const [deger, setDeger] = useState<T>(kayitli);
  const [durum, setDurum] = useState<"" | "suruyor" | "tamam" | "hata">("");
  /** Geri alınacak kayıt: kaydımızdan önceki ve sonraki hâl. Geri al yalnız bu farkı ters çevirir; arada başkasının eklediği kalır. */
  const [onceki, setOnceki] = useState<{ once: T; sonra: T } | null>(null);
  const [cakisti, setCakisti] = useState(false);
  const [kapEl, kap] = useState<HTMLElement | null>(null);
  // Son hâller ref'te durur: zamanlayıcı ve ekrandan çıkış eski çizimin değerini kaydetmesin.
  const son = useRef({ deger, kayitli, gecerli, kaydet });
  useLayoutEffect(() => {
    son.current = { deger, kayitli, gecerli, kaydet };
  });
  /** Sunucuya giden değer: kimliği orada verilen yeni madde ya da düzeltilen boşluk yüzünden kayıt sonsuza dek "farklı" görünmesin. */
  const giden = useRef<string | null>(null);
  const calisiyor = useRef(false);
  const yeniden = useRef<() => void>(() => {});
  const kayitliJs = js(kayitli);
  const temel = useRef(kayitliJs);

  const birlestir = useCallback(() => {
    const { deger: d, kayitli: k } = son.current;
    const yerel = js(d);
    let y = k;
    if (yerel !== temel.current && yerel !== giden.current) {
      const b = ucluBirlestir<T>(JSON.parse(temel.current), d, k);
      y = b.deger;
      if (b.cakisma) setCakisti(true);
    }
    son.current.deger = y;
    setDeger(y);
    temel.current = js(k);
  }, []);

  useEffect(() => {
    // Sunucudaki kayıt değişti. Yerelde bekleyen düzenleme yoksa ekrana alınır; varsa ikisi birleşir: listenin tamamı gittiği
    // için eldeki eski liste öteki sekmenin eklediğini siliyordu (1 Ocak 2027).
    if (temel.current === kayitliJs) return;
    // Giden kaydın sonucu belli değilken karar verilmez: kabul edildiyse kayıt budur, reddedildiyse (409) dene() birleştirir.
    if (calisiyor.current) return;
    birlestir();
  }, [kayitliJs, birlestir]);

  const dene = useCallback(async (): Promise<void> => {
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
      giden.current = null;
      if (js(son.current.kayitli) !== temel.current) birlestir();
      if (son.current.gecerli(son.current.deger)) d = son.current.deger;
      else if (js(son.current.kayitli) !== js(once)) return false;
      giden.current = js(d);
      once = son.current.kayitli;
      return true;
    };
    const yolla = () => siradaKaydet(() => son.current.kaydet(d), hazir);
    let ok = await yolla();
    // Sunucu reddettiyse (ör. 409, liste yenilendi) kısa süre sonra bir kez daha denenir.
    if (!ok) {
      await new Promise((r) => setTimeout(r, 1500));
      ok = hazir() ? await yolla() : null;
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
    const sonuc = kayittanSonra<T>(d, son.current.deger, son.current.kayitli);
    son.current.deger = sonuc;
    setDeger(sonuc);
    temel.current = js(son.current.kayitli);
    giden.current = null;
    calisiyor.current = false;
    setOnceki({ once, sonra: son.current.kayitli });
    setDurum("tamam");
    if (js(sonuc) !== temel.current) setTimeout(() => yeniden.current(), 0);
  }, [birlestir]);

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
  // Ekrandan çıkınca bekleyen değişiklik kaybolmaz.
  useEffect(() => () => void dene(), [dene]);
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
      durum={bekliyor && !gecerli(deger) ? "eksik" : bekliyor && durum !== "suruyor" && durum !== "hata" ? "bekliyor" : durum}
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

/** Uygulanmamış taslaklar: başka ekrana gidip dönünce kaybolmaz (sayfa yenilenene kadar). */
const TASLAKLAR = new Map<string, { temel: string; deger: unknown }>();
export function useTaslak<T>(anahtar: string, kayitli: T, kaydet: Kaydet<T>) {
  const kayitliJs = js(kayitli);
  const [deger, yaz] = useState<T>(() => {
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
    son.current = { deger, kayitli, kaydet };
  });
  const gidiyor = useRef(false);
  /** Sunucudaki yeni kaydı taslağa işler. eldeki: kaydımız kabul edildi, gönderirken elde olan; yoksa kaydı başkası değiştirmiştir ve
   * uygulanmamış taslak silinmez, yeni kayıtla birleşir ("Uygulayınca değişecekler" farkı güncel kayda göre gösterir). */
  const isle = (eldeki?: T) => {
    const { deger: d, kayitli: k } = son.current;
    const b = eldeki !== undefined ? kayittanSonra<T>(eldeki, d, k) : ucluBirlestir<T>(JSON.parse(temel.current), d, k).deger;
    temel.current = js(k);
    if (js(b) === temel.current) TASLAKLAR.delete(anahtar);
    else TASLAKLAR.set(anahtar, { temel: temel.current, deger: b });
    son.current.deger = b;
    yaz(b);
  };
  useEffect(() => {
    // Kendi kaydımız yoldayken karar verilmez; gonder() sonucuna göre işler.
    if (temel.current !== kayitliJs && !gidiyor.current) isle();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız sunucudaki kayıt içerik olarak değişince
  }, [kayitliJs]);
  const setDeger = (x: T) => {
    if (js(x) === kayitliJs) TASLAKLAR.delete(anahtar);
    else TASLAKLAR.set(anahtar, { temel: kayitliJs, deger: x });
    yaz(x);
  };
  const degisti = js(deger) !== kayitliJs;
  useEffect(() => {
    if (!degisti) return;
    const uyar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", uyar);
    return () => window.removeEventListener("beforeunload", uyar);
  }, [degisti]);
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
    const ayni = () => js(son.current.kayitli) === basildiginda;
    let eldeki = x;
    gidiyor.current = true;
    // Yalnız basıldığında görülen kayıt hâlâ geçerliyse gider. Değiştiyse gönderilmez: kişi birleşmiş hâli görüp kendisi uygular.
    const ok = await siradaKaydet(() => {
      eldeki = uygula ? x : son.current.deger;
      return son.current.kaydet(x);
    }, ayni);
    if (!ok && !ayni()) setSorun("degisti");
    else if (ok === undefined) setSorun("mesgul");
    if (ok) {
      TASLAKLAR.delete(anahtar); // bu arada başka ekrana geçildiyse dönünce eski taslak gelmesin
      await kayitGelsin(() => js(son.current.kayitli) !== temel.current);
      isle(eldeki);
    } else if (js(son.current.kayitli) !== temel.current) isle();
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
    uygula: () => gonder(deger, kayitli),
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
