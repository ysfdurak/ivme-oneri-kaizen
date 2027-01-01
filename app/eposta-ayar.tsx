"use client";
// Tanımlar → E-posta bildirimleri → E-posta ayarları (yalnız sistem yöneticisi, vitrin dışında, sunucu ayarı yokken).
// Microsoft 365 (Graph) ya da web kancası bilgileri buradan girilir; gizli değerler ekrana hiç geri gelmez,
// boş bırakılırsa kayıtlı olan korunur. Kurallar: lib/kurulum.ts → epostaKaydet. Rehber: docs/ILK_KURULUM.md → 7. adım.
import { apiIstek } from "../lib/istek";
import React, { useState } from "react";
import { Check } from "lucide-react";
import { Field } from "./field";

type Ayar = {
  provider: "log" | "graph" | "webhook";
  tenant: string;
  client: string;
  sender: string;
  url: string;
  secretKayitli: boolean;
  hookSecretKayitli: boolean;
};

const REHBER = "https://github.com/ysfdurak/ivme-oneri-kaizen/blob/main/docs/ILK_KURULUM.md#8-e-postay%C4%B1-ba%C4%9Flay%C4%B1n-bt-ile-15-30-dk";

export default function EpostaAyar({ ayar, onSaved, alert }: { ayar: Ayar; onSaved: () => void; alert: (m: string) => void }) {
  const [f, setF] = useState({ ...ayar, secret: "", hookSecret: "", hookSecretSil: false });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((x) => ({ ...x, [k]: v }));

  async function kaydet() {
    setBusy(true);
    try {
      const r = await apiIstek("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ayar", ...f }),
      });
      const b: any = await r.json();
      if (!r.ok) return alert(b.error || "Kaydedilemedi.");
      setF({ ...b.ayar, secret: "", hookSecret: "", hookSecretSil: false });
      alert(b.provider?.ready ? "E-posta ayarı kaydedildi. \"Kendime test e-postası\" ile deneyin." : "E-posta ayarı kaydedildi.");
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="eposta-ayar" open={ayar.provider === "log"}>
      <summary>E-posta ayarları</summary>
      <p className="muted">
        Bilgileri kurumunuzun BT ekibinden alın. Gizli değerler kaydedildikten sonra ekranda görünmez; değiştirmek
        istemiyorsanız boş bırakın. <a href={REHBER} target="_blank" rel="noreferrer">Nasıl alınır?</a>
      </p>
      <fieldset className="eposta-saglayici">
        <legend>Gönderim yolu</legend>
        {(
          [
            ["log", "Kapalı (yalnız giden kutusu)"],
            ["graph", "Microsoft 365 / Outlook"],
            ["webhook", "Web kancası (Power Automate, n8n, SMTP aktarıcı)"],
          ] as const
        ).map(([v, t]) => (
          <label key={v}>
            <input type="radio" name="eposta-saglayici" checked={f.provider === v} onChange={() => set("provider", v)} /> {t}
          </label>
        ))}
      </fieldset>
      {f.provider === "graph" && (
        <div className="form-grid">
          <Field label="Kiracı kimliği (Tenant ID)" hint="Entra ID → Genel bakış. Örn. 1a2b3c4d-…">
            <input value={f.tenant} onChange={(e) => set("tenant", e.target.value)} autoComplete="off" spellCheck={false} />
          </Field>
          <Field label="Uygulama kimliği (Client ID)" hint="Uygulama kaydı → Application (client) ID. Mail.Send (Application) izni verilmiş olmalı.">
            <input value={f.client} onChange={(e) => set("client", e.target.value)} autoComplete="off" spellCheck={false} />
          </Field>
          <Field label="İstemci sırrı (Client secret)" hint={ayar.secretKayitli ? "Kayıtlı. Değiştirmek için yenisini yazın." : "Uygulama kaydı → Certificates & secrets → Value."}>
            <input type="password" value={f.secret} onChange={(e) => set("secret", e.target.value)} autoComplete="new-password" placeholder={ayar.secretKayitli ? "••••••••" : ""} />
          </Field>
          <Field label="Gönderen adres" hint="Paylaşılan posta kutusu önerilir, ör. ivme@sirketiniz.com.tr">
            <input type="email" value={f.sender} onChange={(e) => set("sender", e.target.value)} autoComplete="off" />
          </Field>
        </div>
      )}
      {f.provider === "webhook" && (
        <div className="form-grid">
          <Field label="Web kancası adresi" hint="https:// ile başlamalı. Gövde: {to, subject, html, text}.">
            <input type="url" value={f.url} onChange={(e) => set("url", e.target.value)} autoComplete="off" spellCheck={false} />
          </Field>
          <Field label="Gizli değer (isteğe bağlı)" hint={ayar.hookSecretKayitli ? "Kayıtlı. X-Ivme-Secret başlığında gönderilir." : "Doluysa X-Ivme-Secret başlığında gönderilir."}>
            <input type="password" value={f.hookSecret} onChange={(e) => set("hookSecret", e.target.value)} autoComplete="new-password" placeholder={ayar.hookSecretKayitli ? "••••••••" : ""} />
          </Field>
          {ayar.hookSecretKayitli && (
            <label className="toggle-row">
              <input type="checkbox" checked={f.hookSecretSil} onChange={(e) => set("hookSecretSil", e.target.checked)} /> Kayıtlı gizli değeri kaldır
            </label>
          )}
        </div>
      )}
      <div className="buttons">
        <button className="primary" disabled={busy} onClick={kaydet}>
          <Check size={16} /> E-posta ayarını kaydet
        </button>
      </div>
    </details>
  );
}
