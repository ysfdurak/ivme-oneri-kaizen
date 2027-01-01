"use client";
import { apiIstek, simdikiOturum } from "../lib/istek";
import { excelIndir } from "./excel-indir";
import { getLocale, translate, untranslate } from "../lib/i18n";
import { metinDosyasiOku, metniTabloyaCevir, TabloHatasi } from "../lib/metin-dosyasi";
import { baslikKatla } from "../lib/baslik";
// Toplu kullanıcı yükleme: Excel (.xlsx), CSV ya da Excel'den kopyala-yapıştır.
// Akış: dosyayı oku → sütunları eşleştir → sunucuda deneme (dryRun) → onayla → yeni kişilerin geçici şifrelerini indir.
// Ek kaynaklar: Microsoft 365 rehberi (app/api/rehber) ve e-posta kalıbı (lib/eposta-kalibi.ts); ikisi de yalnız
// satır üretir, ekleme yine önizleme + onayla yapılır. Tanımlar'da olmayan departmanlar isteğe bağlı eklenir.
import React, { useEffect, useState } from "react";
import { Cloud, Download, FileSpreadsheet, Upload, X } from "lucide-react";
import { csvSafe } from "../lib/csv-cell";
import { alanGecerli, KALIPLAR, kalipUygula, type Kalip } from "../lib/eposta-kalibi";
import type { User } from "../lib/model";

type Row = {
  name: string;
  username: string;
  email: string;
  department: string;
  role: string;
  manager: string;
  /** Müdürlük (isteğe bağlı): yeni departman eklenirken bağlanacağı müdürlük. */
  directorate?: string;
  /** E-posta kalıptan üretildi (önizlemede işaretlenir). */
  uretildi?: boolean;
};

// Başlık satırındaki olası yazımlar → alan adı. Büyük/küçük harf ve Türkçe karakter farkı önemsizdir.
const HEADERS: Record<keyof Row, string[]> = {
  name: ["ad soyad", "ad", "adı soyadı", "isim", "name", "full name"],
  username: ["kullanıcı adı", "kullanici adi", "username", "sicil", "sicil no"],
  email: ["e-posta", "eposta", "e-mail", "email", "mail"],
  department: ["departman", "bölüm", "birim", "department"],
  role: ["rol", "role", "yetki"],
  manager: ["yönetici kullanıcı adı", "yönetici", "yonetici", "manager", "manager username"],
  directorate: ["müdürlük", "mudurluk", "directorate"],
  uretildi: [],
};
const norm = baslikKatla;

function toRows(table: any[][]): { rows: Row[]; missing: string[] } {
  const head = (table[0] || []).map(norm);
  const index = Object.fromEntries(
    (Object.keys(HEADERS) as (keyof Row)[]).map((k) => [
      k,
      // Ad sırası önceliktir: dosyada hem "Kullanıcı adı" hem "Sicil" varsa Kullanıcı adı okunur (kör test, 29 Aralık 2026).
      HEADERS[k].map((a) => head.indexOf(norm(a))).find((i) => i >= 0) ?? -1,
    ]),
  ) as Record<keyof Row, number>;
  const missing = (["name", "username", "department"] as (keyof Row)[])
    .filter((k) => index[k] < 0)
    .map((k) => HEADERS[k][0]);
  const rows = table
    .slice(1)
    .filter((r) => r.some((c) => String(c ?? "").trim()))
    .map((r) => {
      const get = (k: keyof Row) =>
        index[k] >= 0 ? String(r[index[k]] ?? "").trim() : "";
      return {
        name: get("name"),
        username: get("username"),
        email: get("email"),
        department: get("department"),
        // Rol İngilizce yazılmışsa ("Employee") Türkçe adına döner; sunucu rolü Türkçe adından tanır.
        // Boş rol boş gider: sunucu var olan kişinin rolünü korur, yeni kişiyi Çalışan yapar.
        role: untranslate(get("role")),
        manager: get("manager"),
        directorate: get("directorate"),
      };
    });
  return { rows, missing };
}

export function download(name: string, text: string, type = "text/csv;charset=utf-8") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export const csvCell = (raw: string, delimiter = ";") => {
  const v = csvSafe(raw);
  return /["\n]/.test(v) || v.includes(delimiter) ? '"' + v.replace(/"/g, '""') + '"' : v;
};

export default function UserImport({
  onClose,
  onDone,
  alert,
  users = [],
}: {
  onClose: () => void;
  onDone: () => Promise<void> | void;
  alert: (m: string) => void;
  /** Mevcut kişiler: e-posta kalıbını adresi eksik olanlara da uygulamak için. */
  users?: User[];
}) {
  // ham: dosyadan/rehberden gelen satırlar; rows: kalıp uygulanmış, sunucuya gidecek hâli.
  const [ham, setHam] = useState<Row[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [kalip, setKalip] = useState<Kalip | "">("");
  const [alan, setAlan] = useState("");
  const [addDepts, setAddDepts] = useState(true);
  const [kalipBilgi, setKalipBilgi] = useState<{ uretilen: number; cakisan: string[] } | null>(null);
  const [rehberDept, setRehberDept] = useState("");
  const [rehberBilgi, setRehberBilgi] = useState("");
  const [paste, setPaste] = useState("");
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState<{
    create: number;
    update: number;
    newDepts?: string[];
    roleChanges?: { name: string; username: string; from: string; to: string }[];
  } | null>(null);
  const [rolOnay, setRolOnay] = useState(false);
  const [created, setCreated] = useState<
    { name: string; username: string; password: string }[] | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [sahip] = useState(simdikiOturum); // denemeyi zamanlayıcı da gönderir

  function load(table: any[][]) {
    setError("");
    setErrors([]);
    setPreview(null);
    const { rows, missing } = toRows(table);
    if (missing.length) {
      setRows([]);
      return setError(
        "Başlık satırında bulunamayan sütun: " + missing.join(", ") + ".",
      );
    }
    if (!rows.length) return setError("Başlık dışında dolu satır yok.");
    setRehberBilgi("");
    setHam(rows);
  }

  // Kalıp, alan adı ya da departman seçeneği değişince satırlar yeniden hazırlanıp sunucuda denenir.
  const kalipHazir = !!kalip && alanGecerli(alan);
  useEffect(() => {
    if (!ham.length) return;
    const k = kalipHazir ? kalipUygula(ham, kalip as Kalip, alan) : null;
    const hazir = k ? k.satirlar : ham;
    setKalipBilgi(k ? { uretilen: k.uretilen, cakisan: k.cakisan } : null);
    setRows(hazir);
    const t = setTimeout(() => send(hazir, true), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send kararlı değil; yalnız girdiler değişince dene
  }, [ham, kalip, alan, kalipHazir, addDepts]);

  // Adresi eksik mevcut kişiler (kalıp yalnız onların boş e-postasını doldurur; başka alan değişmez).
  const userName = (id: string) => users.find((x) => x.id === id)?.username || "";
  const eksikMevcut = users.filter(
    (u) => u.active !== 0 && !u.email && !["director", "gm"].includes(u.role) && !ham.some((r) => r.username === u.username),
  );
  function mevcudaUygula() {
    setError("");
    setHam((h) => [
      ...h,
      ...eksikMevcut.map((u) => ({
        name: u.name,
        username: u.username,
        email: "",
        department: u.department,
        role: "", // rolü değişmesin
        manager: userName(u.manager || ""),
        directorate: u.directorate || "",
      })),
    ]);
  }

  async function rehberdenGetir() {
    setBusy(true);
    setError("");
    setErrors([]);
    setRehberBilgi("");
    try {
      const r = await apiIstek("/api/rehber", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ departman: rehberDept }),
      });
      const b: any = await r.json();
      if (!r.ok) return setError(b.error || "Rehber okunamadı.");
      if (!b.satirlar?.length) return setError("Rehberde uygun kişi bulunamadı.");
      setRehberBilgi(
        `Microsoft 365'ten ${b.satirlar.length} kişi geldi` +
          (b.atlanan ? `, ${b.atlanan} kayıt atlandı (devre dışı, misafir ya da posta kutusu yok)` : "") +
          (b.toplam > b.satirlar.length ? `; ilk ${b.sinir} kişi alındı, departmana göre süzerek kalanları getirin` : "") +
          ".",
      );
      setHam(b.satirlar);
    } catch {
      setError("Sunucuya ulaşılamadı.");
    } finally {
      setBusy(false);
    }
  }

  async function onFile(f: File | undefined) {
    if (!f) return;
    try {
      if (/\.xlsx$/i.test(f.name)) {
        // read-excel-file 9: varsayılan dışa aktarım yok; readSheet ilk sayfanın satırlarını döndürür.
        const { readSheet } = await import("read-excel-file/browser");
        load((await readSheet(f)) as any[][]);
      } else load(metniTabloyaCevir((await metinDosyasiOku(f)).text, getLocale() === "en" ? "en" : "tr"));
    } catch (e) {
      sorunGoster(e);
    }
  }
  function yapistir() {
    try {
      load(metniTabloyaCevir(paste, getLocale() === "en" ? "en" : "tr"));
    } catch (e) {
      sorunGoster(e);
    }
  }
  // Bozuk dosyadan önceki önizleme ekranda kalmaz: yanlış liste onaylanmasın
  function sorunGoster(e: unknown) {
    setHam([]);
    setRows([]);
    setPreview(null);
    setErrors([]);
    setError(e instanceof TabloHatasi ? e.message : "Dosya okunamadı. .xlsx ya da .csv kaydedip tekrar deneyin.");
  }

  async function send(list: Row[], dryRun: boolean) {
    setBusy(true);
    setError("");
    setErrors([]);
    try {
      const r = await apiIstek("/api/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "importUsers", rows: list, dryRun, addDepts, confirmRoles: rolOnay }),
      }, sahip);
      const b: any = await r.json();
      if (!r.ok) {
        setPreview(null);
        setError(b.error || "Yükleme yapılamadı.");
        setErrors(b.errors || []);
        return;
      }
      if (dryRun) {
        setPreview(b.preview);
        setRolOnay(false); // her önizlemede yeniden onaylanır
      }
      else {
        setCreated(b.created || []);
        // Liste bir kez gösterilir; indirmeden sayfa yenilenince herkesin şifresi tek tek sıfırlanıyordu. Kendiliğinden iner.
        if (b.created?.length) sifreIndir(b.created);
        setPreview(null);
        await onDone();
        alert(
          `${b.created.length} kullanıcı eklendi, ${b.updated} kullanıcı güncellendi.`,
        );
      }
    } catch {
      setError("Sunucuya ulaşılamadı.");
    } finally {
      setBusy(false);
    }
  }

  const sifreIndir = (kisiler: { name: string; username: string; password: string }[]) => {
    excelIndir(getLocale() === "en" ? "ivme-temporary-passwords" : "ivme-gecici-sifreler", [
      { ad: "Geçici şifreler", satirlar: [["Ad soyad", "Kullanıcı adı", "Geçici şifre"], ...kisiler.map((c) => [c.name, c.username, c.password])] },
    ]);
  };
  const template = () =>
    getLocale() === "en"
      ? download(
          "ivme-user-template.csv",
          "Full name;Username;E-mail;Department;Role;Manager username;Directorate\n".replaceAll(";", ",") +
            '"Jane Smith (sample row, delete)",sample.jane.smith,jane.smith@example.com,Production,Employee,,Operations\n',
        )
      : download(
          "ivme-kullanici-sablonu.csv",
          "Ad soyad;Kullanıcı adı;E-posta;Departman;Rol;Yönetici kullanıcı adı;Müdürlük\n" +
            "Ayşe Yılmaz (örnek satır, silin);ornek.ayse.yilmaz;ayse.yilmaz@ornek.com;Üretim;Çalışan;;Operasyon Müdürlüğü\n",
        );

  return (
    <section className="panel import-panel" aria-labelledby="import-title">
      <div className="section-heading">
        <h2 id="import-title">
          <FileSpreadsheet size={18} /> Excel'den kullanıcı yükle
        </h2>
        <button
          className="icon-button"
          aria-label="Yüklemeyi kapat"
          onClick={onClose}
        >
          <X size={17} />
        </button>
      </div>
      {created ? (
        <div className="import-result">
          <p>
            <b>Yükleme tamamlandı.</b>{" "}
            {created.length
              ? `${created.length} yeni kişiye tek kullanımlık şifre verildi. Liste bilgisayarınıza indi; kişilere güvenli bir yoldan iletin. İnmediyse aşağıdan yeniden indirin: bu ekran kapanınca şifreler bir daha gösterilmez.`
              : "Yeni kişi yok; mevcut kayıtlar güncellendi."}
          </p>
          <div className="buttons">
            {created.length > 0 && (
              <button
                className="primary"
                onClick={() => sifreIndir(created)}
              >
                <Download size={16} /> Geçici şifreleri indir
              </button>
            )}
            <button className="secondary" onClick={onClose}>
              Kapat
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="muted">
            Sütunlar: <b>Ad soyad, Kullanıcı adı, Departman</b> (zorunlu),
            E-posta, Rol, Yönetici kullanıcı adı, Müdürlük. Aynı kullanıcı adı varsa kayıt
            güncellenir; şifresine dokunulmaz, boş bırakılan rol değişmez. Direktör ve genel müdür buradan
            eklenmez.{" "}
            <button className="text-button" onClick={template}>
              Şablonu indir
            </button>
          </p>
          <div className="import-inputs">
            <label className="secondary file-button">
              <Upload size={16} /> Dosya seç (.xlsx / .csv)
              <input
                type="file"
                className="sr-only"
                accept=".xlsx,.csv,.txt"
                onChange={(e) => {
                  onFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <span className="muted">
              ya da Excel'den kopyalayıp yapıştırın:
            </span>
          </div>
          <textarea
            aria-label="Excel'den yapıştırılan satırlar"
            rows={4}
            placeholder={
              "Ad soyad\tKullanıcı adı\tE-posta\tDepartman\tRol\tYönetici kullanıcı adı"
            }
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
          />
          <div className="buttons">
            <button
              className="secondary"
              disabled={!paste.trim() || busy}
              onClick={yapistir}
            >
              Yapıştırılanı kontrol et
            </button>
          </div>
          <details className="import-kaynak">
            <summary>
              <Cloud size={15} aria-hidden /> Microsoft 365'ten getir
            </summary>
            <p className="muted">
              Kurumunuzun Microsoft 365 rehberinden ad, e-posta, departman ve yönetici bilgisi gelir. E-posta
              ayarlarındaki Microsoft 365 bilgileri kullanılır; uygulama kaydına ayrıca User.Read.All (Application)
              izni verilmelidir. Kişiler önizlemeden sonra, siz onaylayınca eklenir.
            </p>
            <div className="import-inputs">
              <input
                aria-label="Yalnız bu departman (isteğe bağlı)"
                placeholder="Yalnız bu departman (isteğe bağlı)"
                value={rehberDept}
                onChange={(e) => setRehberDept(e.target.value)}
              />
              <button className="secondary" disabled={busy} onClick={rehberdenGetir}>
                Rehberden getir
              </button>
            </div>
          </details>
          <details className="import-kaynak" open={!!kalip}>
            <summary>E-posta kalıbı (isteğe bağlı)</summary>
            <p className="muted">
              Dosyada e-postası boş olan kişilere ad soyaddan adres üretilir, ör. Şükrü Çağlar →
              sukru.caglar@sirketiniz.com.tr. Dosyadaki adres her zaman önceliklidir. Önizlemede kontrol edin.
            </p>
            <div className="import-inputs">
              <select aria-label="E-posta kalıbı" value={kalip} onChange={(e) => setKalip(e.target.value as Kalip | "")}>
                <option value="">Kalıp kullanma</option>
                {(Object.keys(KALIPLAR) as Kalip[]).map((k) => (
                  <option key={k} value={k}>
                    {KALIPLAR[k]}@
                  </option>
                ))}
              </select>
              <input
                aria-label="Alan adı"
                placeholder="sirketiniz.com.tr"
                value={alan}
                onChange={(e) => setAlan(e.target.value)}
                spellCheck={false}
              />
            </div>
            {kalip && alan && !kalipHazir && <p className="error">Alan adı geçerli görünmüyor (ör. sirketiniz.com.tr).</p>}
            {kalipHazir && eksikMevcut.length > 0 && (
              <button className="text-button" disabled={busy} onClick={mevcudaUygula}>
                {`Adresi eksik ${eksikMevcut.length} mevcut kişiye de uygula`}
              </button>
            )}
          </details>
          <label className="toggle-row">
            <input type="checkbox" checked={addDepts} onChange={(e) => setAddDepts(e.target.checked)} />
            <span>Tanımlar'da olmayan departmanları ekle (isteğe bağlı "Müdürlük" sütunuyla; yoksa departman adıyla)</span>
          </label>
          {rehberBilgi && <p className="muted" role="status">{rehberBilgi}</p>}
          {error && (
            <div className="error" role="alert">
              {error}
              {errors.length > 0 && (
                <ul>
                  {errors.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {rows.length > 0 && (
            <div className="table-scroll">
              <table className="mini-table">
                <caption className="sr-only">Yüklenecek ilk satırlar</caption>
                <thead>
                  <tr>
                    <th>Ad soyad</th>
                    <th>Kullanıcı adı</th>
                    <th>E-posta</th>
                    <th>Departman</th>
                    <th>Rol</th>
                    <th>Yönetici</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 8).map((r, i) => (
                    <tr key={i}>
                      <td>{r.name}</td>
                      <td>{r.username}</td>
                      <td>
                        {r.email || "—"}
                        {r.uretildi && <small className="muted"> (kalıp)</small>}
                      </td>
                      <td>{r.department}</td>
                      <td>{r.role || (users.some((u) => u.username === r.username.toLowerCase()) ? "Değişmez" : "Çalışan")}</td>
                      <td>{r.manager || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > 8 && (
                <p className="muted">… ve {rows.length - 8} satır daha</p>
              )}
            </div>
          )}
          {kalipBilgi && (kalipBilgi.uretilen > 0 || kalipBilgi.cakisan.length > 0) && (
            <p className="muted" role="status">
              {`Kalıptan ${kalipBilgi.uretilen} e-posta üretildi.`}{" "}
              {kalipBilgi.cakisan.length > 0 &&
                `Aynı adres çıkan ${kalipBilgi.cakisan.length} kişi e-postasız kalacak: ${kalipBilgi.cakisan.slice(0, 5).join(", ")}.`}
            </p>
          )}
          {!!preview?.roleChanges?.length && (
            <div className="error" role="alert">
              {`Rolü değişecek: ${preview.roleChanges.length} kişi`}
              <ul>
                {preview.roleChanges.slice(0, 50).map((x) => (
                  <li key={x.username}>
                    {x.name} ({x.username}): {x.from} → {x.to}
                  </li>
                ))}
              </ul>
              {preview.roleChanges.length > 50 && <p>{`ve ${preview.roleChanges.length - 50} kişi daha`}</p>}
              <label className="toggle-row">
                <input type="checkbox" checked={rolOnay} onChange={(e) => setRolOnay(e.target.checked)} />
                <span>Listeyi kontrol ettim, roller değişsin</span>
              </label>
            </div>
          )}
          {preview && (
            <div className="buttons">
              <span>
                Kontrol tamam: <b>{preview.create}</b> yeni,{" "}
                <b>{preview.update}</b> güncelleme.
                {!!preview.newDepts?.length && ` Tanımlar'a eklenecek departman: ${preview.newDepts.join(", ")}.`}
              </span>
              <button
                className="primary"
                disabled={busy || (!!preview.roleChanges?.length && !rolOnay)}
                onClick={() => send(rows, false)}
              >
                Yüklemeyi onayla
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
