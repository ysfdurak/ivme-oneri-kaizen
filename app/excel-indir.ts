import { translate } from "@/lib/i18n";
import { xlsxYap, type Sayfa } from "@/lib/xlsx";

/** Dosyayı tarayıcıda üretip indirir; `ad` uzantısızdır. Başlık ve sabit metinler arayüz diliyle yazılır. */
export function excelIndir(ad: string, sayfalar: Sayfa[]) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([xlsxYap(sayfalar, translate)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
  );
  a.download = ad + ".xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
