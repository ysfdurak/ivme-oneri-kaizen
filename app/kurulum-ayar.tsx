"use client";
// Tanımlar → Kurulum ve sürüm (yalnız sistem yöneticisi, yalnız kurum kurulumunda; vitrinde görünmez).
// Onaylı kurulum bildirimi ve varsayılan kapalı sürüm kontrolü: lib/kurulum.ts, kurulum/KURULUM.md → "Haberleşme".
import { apiIstek } from "../lib/istek";
import React, { useEffect, useState } from "react";
import { PackageCheck } from "lucide-react";
import { gunYaz } from "../lib/i18n";
import { Field } from "./field";

type Durum = {
  surum: string;
  bildirim: { acik: boolean; durum: "sorulmadi" | "gonderildi" | "reddedildi"; tarih?: number; kurum?: string };
  surumKontrol: {
    acik: boolean;
    kullanilabilir: boolean;
    sonuc?: { tarih: number; son?: string; yeni?: boolean; guvenlik?: boolean; adres?: string; hata?: string };
  };
};

const gun = (t?: number) => (t ? gunYaz(t) : "");
const EPOSTA = "iletisim@ysfdurak.com";

export default function KurulumAyar({ orgName }: { orgName?: string }) {
  const [d, setD] = useState<Durum | null>(null);
  const [kurum, setKurum] = useState(orgName || "");
  const [iletisim, setIletisim] = useState("");
  const [not, setNot] = useState("");
  const [hata, setHata] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiIstek("/api/kurulum", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: any) => setD(b && !b.vitrin && b.surum ? b : null))
      .catch(() => setD(null));
  }, []);
  if (!d) return null;

  async function post(body: any) {
    setBusy(true);
    setHata("");
    try {
      const r = await apiIstek("/api/kurulum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const b: any = await r.json();
      if (!r.ok) throw Error(b.error);
      setD(b);
    } catch (e: any) {
      setHata(e.message || "İşlem yapılamadı.");
    } finally {
      setBusy(false);
    }
  }

  const s = d.surumKontrol.sonuc;
  const mailto = `mailto:${EPOSTA}?subject=${encodeURIComponent("İvme kurulum bildirimi")}&body=${encodeURIComponent(`Kurum: ${kurum}\nSürüm: ${d.surum}\n`)}`;
  return (
    <section className="panel def-panel" aria-labelledby="kurulum-setting">
      <div className="section-heading">
        <h2 id="kurulum-setting">
          <PackageCheck size={18} aria-hidden /> Kurulum ve sürüm
        </h2>
      </div>
      <p className="muted">Kurulu sürüm: <b>{d.surum}</b></p>

      {d.bildirim.acik && d.bildirim.durum === "sorulmadi" && (
        <div className="kurulum-bildirim">
          <h3>Kurulumunuzu geliştiriciye bildirmek ister misiniz?</h3>
          <p className="muted">
            İsteğe bağlıdır. Yalnız aşağıda yazdıklarınız ve sürüm numarası bir kez gönderilir; öneri, kişi ya da
            kullanım verisi gönderilmez. Böylece güvenlik güncellemelerinden haberdar edilebilir, ihtiyaçlarınız
            birlikte değerlendirilebilir.
          </p>
          <Field label="Kurum adı">
            <input value={kurum} onChange={(e) => setKurum(e.target.value)} maxLength={120} />
          </Field>
          <Field label="İletişim e-postası (isteğe bağlı)" hint="Yazarsanız güncelleme ya da destek için size dönülebilir.">
            <input type="email" value={iletisim} onChange={(e) => setIletisim(e.target.value)} maxLength={200} />
          </Field>
          <Field label="Not (isteğe bağlı)">
            <textarea value={not} onChange={(e) => setNot(e.target.value)} maxLength={1000} rows={2} />
          </Field>
          <div className="buttons">
            <button className="primary" disabled={busy} onClick={() => post({ action: "bildir", kurum, iletisim, not })}>
              Bildir
            </button>
            <button className="secondary" disabled={busy} onClick={() => post({ action: "reddet" })}>
              Bildirmeyeceğim
            </button>
            <a className="text-button" href={mailto}>E-postayla bildir</a>
          </div>
        </div>
      )}
      {d.bildirim.durum === "gonderildi" && (
        <p className="muted">{`Kurulum bildirimi ${gun(d.bildirim.tarih)} tarihinde gönderildi (${d.bildirim.kurum}). Teşekkürler.`}</p>
      )}
      {d.bildirim.durum === "reddedildi" && (
        <p className="muted">
          Kurulum bildirilmedi. Fikrinizi değiştirirseniz <a href={mailto}>e-postayla</a> bildirebilirsiniz.
        </p>
      )}

      {d.surumKontrol.kullanilabilir && (
        <>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={d.surumKontrol.acik}
              disabled={busy}
              onChange={(e) => post({ action: "surumKontrol", acik: e.target.checked })}
            />
            <span>
              <b>Yeni sürüm kontrolü.</b> Açıkken bu ekran en çok günde bir kez, yalnız proje adı ve kurulu sürüm
              numarasıyla yeni sürüm olup olmadığını sorar. Başka hiçbir bilgi gönderilmez. Varsayılan kapalıdır.
            </span>
          </label>
          {d.surumKontrol.acik && s && (
            <p className={s.guvenlik ? "warn-text" : "muted"} role="status">
              {s.hata ? s.hata : s.yeni ? `Yeni sürüm var: ${s.son}.` : `Güncelsiniz (son sürüm ${s.son}).`}{" "}
              {s.guvenlik && <b>Bu bir güvenlik güncellemesi.</b>}{" "}
              {s.yeni && s.adres && (
                <a href={s.adres} target="_blank" rel="noreferrer">Sürüm notları</a>
              )}{" "}
              <button className="text-button" disabled={busy} onClick={() => post({ action: "simdiKontrol" })}>
                Şimdi denetle
              </button>
            </p>
          )}
        </>
      )}
      {hata && <p className="error" role="alert">{hata}</p>}
    </section>
  );
}
