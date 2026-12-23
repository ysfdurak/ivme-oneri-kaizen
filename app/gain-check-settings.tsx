"use client";
// Tanımlar › Kazanç kontrolü: onaylanan kazancın 30/60/90 gün sonra yeniden ölçülmesi. Varsayılan kapalı (kullanıcı kararı).
import { useState } from "react";
import { GAIN_CHECK_DAYS, gainCheckSettings } from "@/lib/gain-check";
import type { State } from "@/lib/model";

export function GainCheckPanel({
  state,
  busy,
  command,
}: {
  state: State;
  busy: boolean;
  command: (body: any, close?: boolean, message?: string) => any;
}) {
  const c = gainCheckSettings(state);
  const [min, setMin] = useState(String(c.minAmount));
  const save = (x: Partial<typeof c>, message = "Kazanç kontrolü ayarı güncellendi.") =>
    command({ action: "gainCheckSettings", enabled: c.enabled, days: c.days, minAmount: c.minAmount, ...x }, false, message);
  return (
    <section className="panel def-panel" aria-labelledby="gain-check-setting">
      <div className="section-heading">
        <h2 id="gain-check-setting">Kazanç kontrolü</h2>
      </div>
      <label className="toggle-row">
        <input
          type="checkbox"
          checked={c.enabled}
          disabled={busy}
          onChange={(e) =>
            save(
              { enabled: e.target.checked },
              e.target.checked ? "Kazanç kontrolü açıldı." : "Kazanç kontrolü kapatıldı.",
            )
          }
        />
        <span>
          Açıkken onaylanan aylık ve yıllık parasal kazanç bir süre sonra yeniden ölçülür. İş, kazancı giren kişinin
          listesine düşer. Sonuç “sürüyor”, “azaldı” ya da “kayboldu” olarak yazılır; onaylı kazanç, puan ve ödül
          değişmez. Ayar açılmadan önce onaylanan kazançlar kontrole girmez.
        </span>
      </label>
      {c.enabled && (
        <>
          <label className="toggle-row">
            <select
              aria-label="Kontrol süresi"
              value={c.days}
              disabled={busy}
              onChange={(e) => save({ days: Number(e.target.value) })}
            >
              {GAIN_CHECK_DAYS.map((d) => (
                <option key={d} value={d}>
                  {d + " gün"}
                </option>
              ))}
            </select>
            <span>Kazancın onaylandığı günden kaç gün sonra ölçülsün?</span>
          </label>
          <label className="toggle-row">
            <input
              type="number"
              min={0}
              step="1"
              style={{ width: 120, flex: "0 0 auto" }}
              aria-label="Kontrole girecek en az ilk yıl kazancı"
              value={min}
              disabled={busy}
              onChange={(e) => setMin(e.target.value)}
              onBlur={() => {
                if (min.trim() === "" || !(Number(min) >= 0)) setMin(String(c.minAmount));
                else if (Number(min) !== c.minAmount) save({ minAmount: Number(min) });
              }}
            />
            <span>
              İlk yıl kazancı bu tutarın (₺) altında kalanlar kontrol edilmez. 0 yazılırsa hepsi kontrol edilir.
            </span>
          </label>
        </>
      )}
    </section>
  );
}
