"use client";
import { useLayoutEffect, useRef } from "react";
import { getLocale } from "@/lib/i18n";
import { tutarOku, tutarYaz } from "@/lib/tutar";

/** Binlik ayırıcılı tutar kutusu. Değer dışarıya noktalı düz sayı metni olarak çıkar ("1500.5"). */
export default function TutarKutusu({
  value,
  onChange,
  ...kalan
}: { value: string | number | undefined | null; onChange: (v: string) => void } & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type"
>) {
  const kutu = useRef<HTMLInputElement>(null);
  /** İmleç, sağında kalan rakam sayısıyla hatırlanır: ayırıcı eklenince yer kaymasın. */
  const sagda = useRef<number | null>(null);
  const dil = getLocale() === "en" ? "en" : "tr";
  const yazi = tutarYaz(value, dil);
  useLayoutEffect(() => {
    const e = kutu.current;
    if (!e || sagda.current === null || document.activeElement !== e) return;
    let i = e.value.length;
    for (let n = sagda.current; i > 0 && n > 0; i--) if (/\d/.test(e.value[i - 1])) n--;
    e.setSelectionRange(i, i);
    sagda.current = null;
  });
  return (
    <input
      {...kalan}
      ref={kutu}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={yazi}
      onChange={(e) => {
        const el = e.target,
          yer = el.selectionStart ?? el.value.length;
        sagda.current = el.value.slice(yer).replace(/\D/g, "").length;
        const n = e.nativeEvent as InputEvent;
        const fark = Math.max(0, el.value.length - yazi.length);
        const eklenen = n.inputType?.startsWith("delete") ? "" : (n.data ?? el.value.slice(Math.max(0, yer - fark), yer));
        onChange(tutarOku(el.value, eklenen, dil));
      }}
    />
  );
}
