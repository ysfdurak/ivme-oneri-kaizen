// Excel (.xlsx) dosyası yazar. Dışa aktarmaların hepsi bunu kullanır (kullanıcı kararı 28 Aralık 2026): tutarlar gerçek sayı olur,
// Excel'in kendi diliyle binlik ayırıcılı görünür ve toplanabilir. Ek paket yoktur: dosya, sıkıştırılmamış bir zip içinde beş-altı
// kısa XML'dir. Metin hücresi her zaman metindir; "=" ile başlayan yazı formül olmaz (CSV'deki kesme işaretine gerek kalmaz).
export type Hucre = string | number | null | undefined;
export type Sayfa = {
  ad: string;
  /** İlk satır başlıktır. */
  satirlar: Hucre[][];
  /** Tablonun altına yazılan açıklamalar. */
  notlar?: string[];
};

const kacis = (s: string) =>
  s
    // XML 1.0'da yasak denetim karakterleri dosyayı bozuk açtırır; yarım kalmış emoji çifti de.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
export const sutunAdi = (i: number): string => (i >= 26 ? sutunAdi(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
const TARIH = /^(\d{4})-(\d{2})-(\d{2})$/;
/** YYYY-AA-GG → Excel gün sayısı; takvimde olmayan gün null. */
const gunSayisi = (t: string) => {
  const m = TARIH.exec(t);
  if (!m) return null;
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return new Date(ms).toISOString().slice(0, 10) === t && +m[1] >= 1900 ? ms / 86400000 + 25569 : null;
};
/** Excel hücreye en çok 32.767 karakter alır. */
const SINIR = 32767;

function hucreXml(v: Hucre, yer: string, stil?: number) {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number")
    return Number.isFinite(v) ? `<c r="${yer}" s="${stil ?? (Number.isInteger(v) ? 2 : 3)}"><v>${v}</v></c>` : "";
  const gun = stil === undefined ? gunSayisi(v) : null;
  if (gun !== null) return `<c r="${yer}" s="4"><v>${gun}</v></c>`;
  return `<c r="${yer}" t="inlineStr"${stil ? ` s="${stil}"` : ""}><is><t xml:space="preserve">${kacis(v.slice(0, SINIR))}</t></is></c>`;
}
function sayfaXml(s: Sayfa) {
  const n = Math.max(1, ...s.satirlar.map((r) => r.length));
  const en = Array.from({ length: n }, (_, i) =>
    Math.min(50, Math.max(9, ...s.satirlar.slice(0, 500).map((r) => (typeof r[i] === "number" ? String(r[i]).length + 5 : String(r[i] ?? "").length + 2)))),
  );
  const satir = (r: Hucre[], i: number, stil?: number) =>
    `<row r="${i + 1}">${r.map((v, k) => hucreXml(v, sutunAdi(k) + (i + 1), stil)).join("")}</row>`;
  const govde = s.satirlar.map((r, i) => satir(r, i, i ? undefined : 1)).join("");
  const not = (s.notlar || []).map((t, k) => satir([t], s.satirlar.length + 1 + k, 5)).join("");
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${en.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>` +
    `<sheetData>${govde}${not}</sheetData>` +
    (s.satirlar.length > 1 ? `<autoFilter ref="A1:${sutunAdi(n - 1)}${s.satirlar.length}"/>` : "") +
    `</worksheet>`
  );
}
const STILLER =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF666666"/><name val="Calibri"/></font></fonts>` +
  `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEFEAFB"/></patternFill></fill></fills>` +
  `<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6">` +
  `<xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/>` +
  // 3: #,##0 · 4: #,##0.00 · 14: kısa tarih; üçü de Excel'in diline göre görünür.
  `<xf numFmtId="3" applyNumberFormat="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf numFmtId="14" applyNumberFormat="1"/><xf fontId="2" applyFont="1"/>` +
  `</cellXfs></styleSheet>`;

const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc32 = (b: Uint8Array) => {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
/** Sıkıştırmasız zip (yöntem 0). */
function zip(dosyalar: [string, string][]): Uint8Array<ArrayBuffer> {
  const yaz = new TextEncoder();
  const parca: Uint8Array[] = [],
    dizin: Uint8Array[] = [];
  let yer = 0;
  for (const [ad, metin] of dosyalar) {
    const a = yaz.encode(ad),
      d = yaz.encode(metin),
      c = crc32(d);
    const ortak = (v: DataView, i: number) => {
      v.setUint16(i, 20, true); // gereken sürüm
      v.setUint16(i + 2, 0x0800, true); // UTF-8 ad
      v.setUint16(i + 8, 0x21, true); // tarih 1980-01-01: aynı veri aynı dosyayı verir
      v.setUint32(i + 10, c, true);
      v.setUint32(i + 14, d.length, true);
      v.setUint32(i + 18, d.length, true);
      v.setUint16(i + 22, a.length, true);
    };
    const bas = new Uint8Array(30 + a.length),
      bv = new DataView(bas.buffer);
    bv.setUint32(0, 0x04034b50, true);
    ortak(bv, 4);
    bas.set(a, 30);
    const kay = new Uint8Array(46 + a.length),
      kv = new DataView(kay.buffer);
    kv.setUint32(0, 0x02014b50, true);
    kv.setUint16(4, 20, true);
    ortak(kv, 6);
    kv.setUint32(42, yer, true);
    kay.set(a, 46);
    parca.push(bas, d);
    dizin.push(kay);
    yer += bas.length + d.length;
  }
  const dizinBoyu = dizin.reduce((t, x) => t + x.length, 0);
  const son = new Uint8Array(22),
    sv = new DataView(son.buffer);
  sv.setUint32(0, 0x06054b50, true);
  sv.setUint16(8, dosyalar.length, true);
  sv.setUint16(10, dosyalar.length, true);
  sv.setUint32(12, dizinBoyu, true);
  sv.setUint32(16, yer, true);
  const cikti = new Uint8Array(yer + dizinBoyu + 22);
  let i = 0;
  for (const x of [...parca, ...dizin, son]) {
    cikti.set(x, i);
    i += x.length;
  }
  return cikti;
}

/** Sayfa adı: Excel \ / ? * [ ] : kabul etmez, 31 karakteri ve aynı adı geçmez. */
const sayfaAdlari = (adlar: string[]) => {
  const var_ = new Set<string>();
  return adlar.map((x, i) => {
    const temiz = x.replace(/[\\/?*[\]:]/g, " ").replace(/^'+|'+$/g, "").trim().slice(0, 31) || "Sayfa " + (i + 1);
    let ad = temiz;
    for (let n = 2; var_.has(ad.toLowerCase()); n++) ad = temiz.slice(0, 28) + " " + n;
    var_.add(ad.toLowerCase());
    return ad;
  });
};

/** `simge`: başlık ve açıklamalardaki "₺" yer tutucusunu kurumun para birimine çevirir (lib/model.ts › withCurrency). Veri hücresine
 * uygulanmaz: kullanıcının yazdığı "₺" onun metnidir. Ekranda bunu JSX çevirisi yapar; dosyada yapılmıyordu, dolar kullanan
 * kurumun raporu ₺ başlığıyla iniyordu (1 Ocak 2027). */
export function xlsxYap(sayfalar: Sayfa[], cevir: (s: string) => string = (s) => s, simge: (s: string) => string = (s) => s): Uint8Array<ArrayBuffer> {
  const c = sayfalar.map((s) => ({
    ad: cevir(s.ad),
    satirlar: s.satirlar.map((r, i) => r.map((v) => (typeof v !== "string" ? v : i ? cevir(v) : simge(cevir(v))))),
    notlar: s.notlar?.map((x) => simge(cevir(x))),
  }));
  const adlar = sayfaAdlari(c.map((s) => s.ad));
  const tur = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const bag = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const bas = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
  const paket = "http://schemas.openxmlformats.org/package/2006/";
  return zip([
    [
      "[Content_Types].xml",
      `${bas}<Types xmlns="${paket}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="${tur}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${tur}styles+xml"/>` +
        c.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${tur}worksheet+xml"/>`).join("") +
        `</Types>`,
    ],
    ["_rels/.rels", `${bas}<Relationships xmlns="${paket}relationships"><Relationship Id="rId1" Type="${bag}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    [
      "xl/workbook.xml",
      `${bas}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${bag}"><sheets>` +
        adlar.map((ad, i) => `<sheet name="${kacis(ad)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("") +
        `</sheets></workbook>`,
    ],
    [
      "xl/_rels/workbook.xml.rels",
      `${bas}<Relationships xmlns="${paket}relationships">` +
        c.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${bag}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("") +
        `<Relationship Id="rId${c.length + 1}" Type="${bag}/styles" Target="styles.xml"/></Relationships>`,
    ],
    ["xl/styles.xml", STILLER],
    ...c.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sayfaXml(s)] as [string, string]),
  ]);
}
