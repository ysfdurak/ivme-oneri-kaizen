"use client";
// Ödül kuralları (yalnız sistem yöneticisi). Puanı ve net kazanç şartını karşılayan kurallardan en yüksek
// kademeyi veren uygulanır (lib/rewards.ts pickRule); yazılış sırası sonucu değiştirmez. Çakışan ya da
// hiç uygulanamayacak kural girilirse kaydetmeden önce uyarı görünür (rewardRuleWarnings).
// Kayıt puanlamada otomatik oluşur ve ödül sorumlusuna (İK) düşer.
import React from "react";
import { translate } from "../lib/i18n";
import { UygulaCubugu, listeFarki, useTaslak } from "./otomatik-kayit";
import { yeniSatirKimligi } from "../lib/gonderim";
import TutarKutusu from "./tutar-kutusu";
import { AlertTriangle, Gift, Plus, Trash2 } from "lucide-react";
import { money, type State } from "../lib/model";
import { scoringOf, sortedGrades } from "../lib/definitions";
import {
  DEFAULT_REWARD_SETTINGS,
  RewardRule,
  RewardSettings as RS,
  rewardRuleWarnings,
  rewardText,
} from "../lib/rewards";

const sayisal = (x: RS): RS => ({
  ...x,
  rules: x.rules.map((k) => ({ ...k, value: Number(k.value) || 0, minNet: k.minNet == null ? null : Number(k.minNet) || 0 })),
});
export default function RewardSettings({
  state,
  users,
  command,
}: {
  state: State;
  users: { role: string; active?: number }[];
  command: (data: any, close?: boolean, success?: string) => Promise<any>;
}) {
  const saved = state.settings?.rewards || DEFAULT_REWARD_SETTINGS;
  const taslak = useTaslak<RS>("odul", saved, (x) => command({ action: "rewardSettings", settings: sayisal(x) }, false, "Ödül kuralları kaydedildi."));
  const { deger: rs, setDeger: setRs } = taslak;
  // Özet satırı kuralın kendi adıyla başlar; bütünü sözlükteki kalıba uymaz, parçaları ayrı çevrilir.
  const kural = (r: RewardRule) =>
    [translate(r.minGrade ? r.minGrade + " ve üstü" : "en az " + (Number(r.minScore) || 0) + " puan"), r.minNet ? translate("net en az " + money(Number(r.minNet))) : "", translate(rewardText(r.kind, Number(r.value) || 0, r.label))]
      .filter(Boolean)
      .join(", ");
  const set = (i: number, patch: Partial<RewardRule>) =>
    setRs({
      ...rs,
      rules: rs.rules.map((r, j) => (j === i ? { ...r, ...patch } : r)),
    });
  const hasReviewer = users.some((u) => u.role === "reward" && u.active !== 0);
  const grades = sortedGrades(scoringOf(state).grades);
  const warnings = rewardRuleWarnings(
    rs.rules.map((r) => ({
      ...r,
      minScore: Number(r.minScore) || 0,
      minNet: r.minNet == null ? null : Number(r.minNet) || 0,
      value: Number(r.value) || 0,
      label: String(r.label || "").trim() || "?",
    })),
    grades,
  );

  return (
    <section className="panel def-panel" aria-labelledby="reward-title">
      <div className="section-heading">
        <div>
          <h2 id="reward-title">
            <Gift size={18} aria-hidden /> Ödül kuralları
          </h2>
          <p className="muted">
            Öneri puanlanınca, sınıf (ya da puan), net kazanç ve kazanç dönemi
            şartını karşılayan kurallardan en yüksek ödülü veren uygulanır;
            kuralların yazılış sırası sonucu değiştirmez. Sınıflar Tanımlar →
            Puan tablosu'ndan gelir; eski tablo puanı sınıfsızdır, sınıf
            şartlı kurala uymaz. Kademe önce ödül türüne (maaş katı, sonra tutar, sonra
            hediye / belge), sonra değere göre belirlenir. Ödül kaydı "Ödül
            sorumlusu (İK)" rolündeki kişilere düşer; İK onaylar, değiştirir ya
            da reddeder. Maaş bilgisi tutulmaz: "0,5 brüt maaş" bir talimattır.
            Net kazanç = ilk yıl kazancı − uygulama maliyeti; tek seferlik kazanç
            da ilk yıl kazancı sayılır. Bir kuralı yalnız her ay ya da her yıl
            tekrar eden kazanca bağlamak için "Kazanç dönemi: Yalnız
            yinelenen" seçin (CalHR 2019 tek seferlik tasarrufa daha
            düşük oran uygular).
          </p>
        </div>
      </div>
      <div className="reward-settings">
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={rs.enabled}
            onChange={(e) => setRs({ ...rs, enabled: e.target.checked })}
          />
          <span>Otomatik ödül açık</span>
        </label>
        <label className="field compact-field">
          <span>Birlikte önerenlerde</span>
          <select
            value={rs.split}
            onChange={(e) => setRs({ ...rs, split: e.target.value as any })}
          >
            <option value="equal">Değer kişiler arasında eşit bölünür</option>
            <option value="each">Her kişi değerin tamamını alır</option>
          </select>
        </label>
        <div className="table-scroll">
          <table className="mini-table rule-table">
            <caption className="sr-only">Ödül kuralları</caption>
            <thead>
              <tr>
                <th>En az sınıf</th>
                <th>En az puan</th>
                <th>En az net kazanç (₺)</th>
                <th>Kazanç dönemi</th>
                <th>Ödül türü</th>
                <th>Değer</th>
                <th>Ödül adı</th>
                <th>Örnek</th>
                <th>
                  <span className="sr-only">Sil</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rs.rules.map((r, i) => (
                <tr key={r.id || i}>
                  <td>
                    <select
                      aria-label={"Kural " + (i + 1) + " en az sınıf"}
                      value={r.minGrade || ""}
                      onChange={(e) =>
                        set(i, { minGrade: e.target.value || null })
                      }
                    >
                      <option value="">Şart yok</option>
                      {grades.map((g) => (
                        <option key={g.name} value={g.name}>
                          {g.name} ({g.min}+)
                        </option>
                      ))}
                      {r.minGrade &&
                        !grades.some((g) => g.name === r.minGrade) && (
                          <option value={r.minGrade}>
                            {r.minGrade} (tabloda yok)
                          </option>
                        )}
                    </select>
                  </td>
                  <td>
                    <input
                      aria-label={"Kural " + (i + 1) + " en az puan"}
                      type="number"
                      min={0}
                      max={100}
                      value={r.minScore}
                      onChange={(e) =>
                        set(i, { minScore: Number(e.target.value) })
                      }
                    />
                  </td>
                  <td>
                    <TutarKutusu
                      aria-label={"Kural " + (i + 1) + " en az net kazanç"}
                      placeholder="Şart yok"
                      value={r.minNet ?? ""}
                      // Yazılırken metin kalır ("1500," → "1500,5"); uygulanırken sayıya çevrilir.
                      onChange={(v) => set(i, { minNet: v === "" ? null : (v as any) })}
                    />
                  </td>
                  <td>
                    <select
                      aria-label={"Kural " + (i + 1) + " kazanç dönemi"}
                      value={r.gainPeriod === "recurring" ? "recurring" : "all"}
                      onChange={(e) =>
                        set(i, { gainPeriod: e.target.value as any })
                      }
                    >
                      <option value="all">Hepsi</option>
                      <option value="recurring">Yalnız yinelenen</option>
                    </select>
                  </td>
                  <td>
                    <select
                      aria-label={"Kural " + (i + 1) + " ödül türü"}
                      value={r.kind}
                      onChange={(e) => set(i, { kind: e.target.value as any })}
                    >
                      <option value="salary">Maaş katı</option>
                      <option value="amount">Tutar (₺)</option>
                      <option value="gift">Hediye / belge</option>
                    </select>
                  </td>
                  <td>
                    <TutarKutusu
                      aria-label={"Kural " + (i + 1) + " değer"}
                      disabled={r.kind === "gift"}
                      value={r.kind === "gift" ? "" : r.value}
                      onChange={(v) => set(i, { value: v as any })}
                    />
                  </td>
                  <td>
                    <input
                      aria-label={"Kural " + (i + 1) + " ödül adı"}
                      className="rule-name"
                      maxLength={60}
                      value={r.label}
                      onChange={(e) => set(i, { label: e.target.value })}
                    />
                  </td>
                  <td className="muted">
                    {rewardText(r.kind, Number(r.value) || 0, r.label)}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={"Kural " + (i + 1) + " sil"}
                      onClick={() =>
                        setRs({
                          ...rs,
                          rules: rs.rules.filter((_, j) => j !== i),
                        })
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {warnings.length > 0 && (
          <div className="warning" role="status">
            <AlertTriangle size={20} aria-hidden />
            <div>
              <b>Kurallarda dikkat edilecekler</b>
              <ul>
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {!hasReviewer && (
          <p className="muted">
            Ödül sorumlusu (İK) rolünde kimse yok; kayıtları sistem yöneticisi
            görür.
          </p>
        )}
      </div>
      <UygulaCubugu
        t={taslak}
        uyari={warnings.length ? "Bazı kurallar hiç uygulanmayacak. Yukarıdaki uyarıları oku." : ""}
        farklar={[
          ...(rs.enabled !== saved.enabled ? [rs.enabled ? "Ödül kuralları açılacak" : "Ödül kuralları kapanacak"] : []),
          ...(rs.split !== saved.split ? ["Birlikte önerenlerde paylaşım değişecek"] : []),
          ...listeFarki("Kural", saved.rules, rs.rules, (x) => x.label, kural),
        ]}
      >
        <button
          type="button"
          className="secondary"
          disabled={rs.rules.length >= 10}
          onClick={() =>
            setRs({
              ...rs,
              rules: [
                ...rs.rules,
                {
                  id: yeniSatirKimligi("r"),
                  minScore: 0,
                  minGrade: null,
                  minNet: null,
                  gainPeriod: "all",
                  kind: "gift",
                  value: 0,
                  label: translate("Teşekkür belgesi"),
                },
              ],
            })
          }
        >
          <Plus size={16} /> Kural ekle
        </button>
      </UygulaCubugu>
    </section>
  );
}
