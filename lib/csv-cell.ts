/** CSV hücresi: Excel'in formül sanmaması için =, +, -, @, sekme veya satır başıyla başlayan metnin önüne
 * kesme işareti (') konur (CSV/formül enjeksiyonu). Sayılar (-5, 1.250,75) olduğu gibi kalır; içerik silinmez. */
export function csvSafe(value: string) {
  return /^[=+\-@\t\r]/.test(value) && !/^[-+]?\d[\d.,]*%?$/.test(value) ? "'" + value : value;
}

/** İndirilen CSV: Türkçe Excel noktalı virgül ve ondalık virgül, İngilizce Excel virgül ve ondalık nokta bekler
 * (yanlış ayraçta bütün satır tek sütunda açılır). Metinler çağıranın çevirisinden geçer. */
export function csvText(rows: (string | number)[][], en: boolean, translate: (s: string) => string) {
  const cell = (x: string | number) => {
    const raw = typeof x === "number" ? (en ? String(x) : String(x).replace(".", ",")) : csvSafe(translate(String(x ?? "")));
    return '"' + raw.replace(/"/g, '""') + '"';
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(en ? "," : ";")).join("\r\n");
}
