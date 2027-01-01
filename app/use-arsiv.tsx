"use client";
// Büyük kurumda eski kayıtların sayfa sayfa indirilmesi (sunucu: app/api/arsiv, lib/veri/arsiv.ts).
// Açılışta açık işler ve son dönem gelir; bu kanca, açık ekranın gerçekten ihtiyaç duyduğu kadar eski kaydı ister.
import { apiIstek } from "../lib/istek";
import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LoaderCircle } from "lucide-react";
import { intlLocale } from "../lib/i18n";
import type { ArsivOzet } from "../lib/veri/arsiv";
import type { Proposal } from "../lib/model";

export type ArsivIstek = {
  /** lib/liste.ts › arsivSorgusu */
  q: string;
  /** En az bu kadar eski kayıt; Infinity: hepsi. */
  adet?: number;
  /** Bu tarihe kadar olanların hepsi. */
  tarih?: string;
};
export type ArsivYol = { toplam: number; yuklenen: number; son: { tarih: string; id: string } | null; bitti: boolean };

/** Yükleme ilerlemesi ekran durumunun dışında tutulur: her sayfada yalnız ilerleme çubuğu yeniden çizilir. */
let ilerleme = { n: 0, t: 0 };
const dinleyen = new Set<() => void>();
const ilerlemeYaz = (x: typeof ilerleme) => {
  ilerleme = x;
  dinleyen.forEach((f) => f());
};
const ilerlemeDinle = (f: () => void) => {
  dinleyen.add(f);
  return () => void dinleyen.delete(f);
};

export function useArsiv(
  arsiv: ArsivOzet | undefined,
  istek: ArsivIstek | null,
  ekle: (gelen: Proposal[], sinir: string) => void,
) {
  const [yollar, setYollar] = useState<Record<string, ArsivYol>>({});
  const [hata, setHata] = useState(false);
  const [deneme, setDeneme] = useState(0);
  const ekleRef = useRef(ekle);
  useEffect(() => {
    ekleRef.current = ekle;
  });
  // Özet yenilenince (eski kayıt değişti ya da bütün durum baştan geldi) sayfalar da baştan istenir.
  const [bagli, setBagli] = useState(arsiv);
  if (bagli !== arsiv) {
    setBagli(arsiv);
    setYollar({});
    setHata(false);
  }
  const yol = istek ? yollar[istek.q] : undefined;
  const q = istek?.q ?? "",
    adet = istek?.adet ?? 0,
    tarih = istek?.tarih;
  const yeterli = (y: ArsivYol) => y.bitti || (tarih ? (y.son?.tarih ?? "") < tarih : y.yuklenen >= adet);
  const yeter = !arsiv || !istek || (!!tarih && arsiv.sinir <= tarih) || (!!yol && yeterli(yol));
  useEffect(() => {
    if (yeter || !arsiv || hata) return;
    const dur = new AbortController();
    const cok = !!tarih || adet === Infinity;
    // Gelen sayfalar biriktirilir, ekran bir kez çizilir: her sayfada yeniden hesaplanan rapor 100.000 öneride 88 sn sürüyordu
    // (27 Aralık 2026 ölçümü). Yarıda bırakılırsa birikenler yine listeye geçer, sonraki istek kaldığı yerden sürer.
    let y: ArsivYol = yol ?? { toplam: 0, yuklenen: 0, son: null, bitti: false };
    let l: Proposal[] = [];
    const bitir = () => {
      if (!l.length && !y.bitti) return;
      ekleRef.current(l, arsiv.sinir);
      l = [];
      const son = y;
      setYollar((o) => ({ ...o, [q]: son }));
    };
    const calis = async () => {
      ilerlemeYaz({ n: y.yuklenen, t: y.toplam });
      try {
        do {
          const p = new URLSearchParams(q);
          p.set("sinir", arsiv.sinir);
          p.set("adet", String(cok ? 1000 : 200));
          if (y.son) p.set("son", y.son.tarih + "|" + y.son.id);
          const r = await apiIstek("/api/arsiv?" + p, { cache: "no-store", signal: dur.signal });
          if (!r.ok) throw Error(String(r.status));
          const b: any = await r.json();
          if (dur.signal.aborted) return;
          l.push(...b.satirlar);
          y = { toplam: b.toplam ?? y.toplam, yuklenen: y.yuklenen + b.satirlar.length, son: b.son, bitti: !b.son };
          ilerlemeYaz({ n: y.yuklenen, t: y.toplam });
        } while (!yeterli(y));
        bitir();
      } catch {
        if (dur.signal.aborted) return;
        bitir();
        setHata(true);
      }
    };
    // Arama yazılırken her harfte istek gitmesin.
    const t = setTimeout(calis, yol ? 0 : 250);
    return () => {
      dur.abort();
      clearTimeout(t);
      bitir();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yeni istek yalnız süzgeç ya da ihtiyaç değişince başlar
  }, [yeter, arsiv, hata, q, adet, tarih, deneme]);
  return {
    yol,
    yukleniyor: !yeter,
    hata,
    yenidenDene: () => {
      setHata(false);
      setDeneme((n) => n + 1);
    },
  };
}
export type Arsiv = ReturnType<typeof useArsiv>;

/** Eski kayıtlar inerken sayıların henüz tamamlanmadığını söyler. */
export function ArsivNotu({ a, toplam }: { a: Arsiv; toplam: number }) {
  const { n, t: gelen } = useSyncExternalStore(ilerlemeDinle, () => ilerleme, () => ilerleme);
  const s = (n: number) => n.toLocaleString(intlLocale());
  if (a.hata)
    return (
      <div className="info-strip arsiv-notu" role="alert">
        <span>Eski kayıtlar yüklenemedi; bu ekrandaki sayılar eksik.</span>
        <button className="text-button" onClick={a.yenidenDene}>
          Yeniden dene
        </button>
      </div>
    );
  if (!a.yukleniyor) return null;
  const t = gelen || toplam;
  return (
    <div className="info-strip arsiv-notu" role="status">
      <LoaderCircle className="spin" size={16} />
      <span>
        {`Eski kayıtlar yükleniyor: ${s(n)} / ${s(t)}. Sayılar yükleme bitince tamamlanır.`}
      </span>
      <progress value={n} max={Math.max(1, t)} aria-label="Eski kayıtların yüklenmesi" />
    </div>
  );
}
