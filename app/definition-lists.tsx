"use client";
import { t, translate } from "../lib/i18n";
// Tanımlar: öneri sınıfları (alt sınıflarıyla), ret ve uygulanamama nedenleri, kazanç türleri,
// puanlama kriterleri ve aşama hedef süreleri. Kurallar lib/definitions.ts içinde; burası yalnız düzenleme ekranı.
import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ListChecks,
  Lock,
  Plus,
  Timer,
  Trash2,
  Trophy,
} from "lucide-react";
import {
  CLOSED,
  DEFAULT_TARGET_DAYS,
  type DayCountMode,
  Proposal,
  State,
  daysBetween,
} from "../lib/model";
import { fixedHolidays } from "../lib/tatiller";
import {
  type Criterion,
  DEFAULT_SCORING,
  LIST_META,
  type Level,
  ListItem,
  ListKey,
  SCORING_LIMITS,
  Scoring,
  TARGET_STAGES,
  listOf,
  scoreTotal,
  scoringOf,
  sortedGrades,
  usageCount,
  validateDayCount,
  validateScoring,
} from "../lib/definitions";

type Cmd = (data: any, close?: boolean, success?: string) => Promise<any>;
const same = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b);

function ItemRows({
  items,
  onChange,
  usage,
  label,
}: {
  items: ListItem[];
  onChange: (x: ListItem[]) => void;
  usage: (it: ListItem) => number;
  label: string;
}) {
  const set = (i: number, patch: Partial<ListItem>) =>
    onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = items.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <ul className="def-items">
      {items.map((it, i) => {
        const used = it.id ? usage(it) : 0;
        return (
          <li
            key={it.id || "yeni-" + i}
            className={it.active ? "" : "inactive"}
          >
            <input
              aria-label={t("{0} · {1}. madde adı", label, i + 1)}
              value={it.locked ? translate(it.name) : it.name}
              maxLength={60}
              disabled={it.locked}
              onChange={(e) => set(i, { name: e.target.value })}
            />
            <label className="def-active">
              <input
                type="checkbox"
                checked={it.active}
                disabled={it.locked}
                onChange={(e) => set(i, { active: e.target.checked })}
              />
              Aktif
            </label>
            <small className="muted">
              {it.locked
                ? "sistem maddesi"
                : used
                  ? used + " kayıtta"
                  : "kullanılmadı"}
            </small>
            <span className="def-tools">
              <button
                type="button"
                className="icon-button"
                aria-label={it.name + " yukarı"}
                disabled={i === 0}
                onClick={() => move(i, -1)}
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={it.name + " aşağı"}
                disabled={i === items.length - 1}
                onClick={() => move(i, 1)}
              >
                <ArrowDown size={14} />
              </button>
              {it.locked ? (
                <span
                  className="icon-button"
                  role="img"
                  aria-label="Kilitli sistem maddesi"
                  title="Sistem maddesi: adı değişmez, silinmez"
                >
                  <Lock size={14} />
                </span>
              ) : (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={it.name + " sil"}
                  disabled={used > 0}
                  title={
                    used > 0
                      ? "Kullanılan madde silinmez; pasife alın."
                      : undefined
                  }
                  onClick={() => onChange(items.filter((_, j) => j !== i))}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function ListSettings({
  k,
  state,
  busy,
  command,
}: {
  k: ListKey;
  state: State;
  busy: boolean;
  command: Cmd;
}) {
  const meta = LIST_META[k];
  const saved = listOf(state, k);
  const [items, setItems] = useState<ListItem[]>(saved);
  const [open, setOpen] = useState<string | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- sunucudaki kayıt içerik olarak değişince yansıt (dizi kimliği her çizimde yeni)
  useEffect(() => setItems(saved), [JSON.stringify(saved)]);
  const dirty = !same(items, saved);
  const ps = state.proposals as Proposal[];
  const nameOf = (id: string) => saved.find((x) => x.id === id)?.name;
  return (
    <section className="panel def-panel" aria-labelledby={"def-" + k}>
      <div className="section-heading">
        <div>
          <h2 id={"def-" + k}>
            <ListChecks size={18} aria-hidden /> {meta.title}
          </h2>
          <p className="muted">
            {meta.hint} Kullanılan madde silinmez, pasife alınır; yeniden
            adlandırma eski kayıtlara da yansır.
          </p>
        </div>
      </div>
      <div className="def-body">
        <ItemRows
          items={items}
          label={meta.title}
          onChange={setItems}
          usage={(it) => usageCount(ps, k, nameOf(it.id) || it.name)}
        />
        {meta.subs && (
          <div className="def-subs">
            {items.map((it, i) => (
              <details
                key={it.id || i}
                open={open === it.id}
                onToggle={(e) =>
                  e.currentTarget.open
                    ? setOpen(it.id)
                    : open === it.id && setOpen(null)
                }
              >
                <summary>
                  {it.name} · alt sınıflar ({(it.subs || []).length})
                </summary>
                <ItemRows
                  items={it.subs || []}
                  label={it.name + " alt sınıfı"}
                  onChange={(subs) =>
                    setItems(
                      items.map((x, j) => (j === i ? { ...x, subs } : x)),
                    )
                  }
                  usage={(sub) =>
                    usageCount(
                      ps,
                      k,
                      (saved.find((x) => x.id === it.id)?.subs || []).find(
                        (x) => x.id === sub.id,
                      )?.name || sub.name,
                      nameOf(it.id) || it.name,
                    )
                  }
                />
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    setItems(
                      items.map((x, j) =>
                        j === i
                          ? {
                              ...x,
                              subs: [
                                ...(x.subs || []),
                                { id: "", name: "", active: true },
                              ],
                            }
                          : x,
                      ),
                    )
                  }
                >
                  <Plus size={14} /> Alt sınıf ekle
                </button>
              </details>
            ))}
          </div>
        )}
      </div>
      <div className="buttons">
        <button
          type="button"
          className="secondary"
          disabled={items.length >= meta.max}
          onClick={() =>
            setItems([
              ...items,
              {
                id: "",
                name: "",
                active: true,
                ...(meta.subs ? { subs: [] } : {}),
              },
            ])
          }
        >
          <Plus size={16} /> Madde ekle
        </button>
        <button
          type="button"
          className="primary"
          disabled={busy || !dirty}
          onClick={() =>
            command(
              { action: "defineList", key: k, items },
              false,
              meta.title + " kaydedildi.",
            )
          }
        >
          Kaydet
        </button>
        {dirty && (
          <span className="muted">Kaydedilmemiş değişiklikler var.</span>
        )}
      </div>
    </section>
  );
}

/** Tavan değişince basamak puanlarını orantılı yeniden dağıtır (en yüksek basamak = tavan). */
const rescale = (levels: Level[], oldMax: number, max: number): Level[] =>
  levels.map((l, k) => ({
    ...l,
    points:
      k === levels.length - 1
        ? max
        : Math.max(0, Math.round(((Number(l.points) || 0) / (oldMax || 1)) * max)),
  }));
/** Basamak puanlarını 0'dan tavana eşit aralıkla dağıtır. */
const evenly = (levels: Level[], max: number): Level[] =>
  levels.map((l, k) => ({
    ...l,
    points: Math.round((max * k) / Math.max(1, levels.length - 1)),
  }));

function ScoringSettings({
  state,
  busy,
  command,
}: {
  state: State;
  busy: boolean;
  command: Cmd;
}) {
  const saved = scoringOf(state);
  const [sc, setSc] = useState<Scoring>(saved);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- sunucudaki kayıt içerik olarak değişince yansıt (dizi kimliği her çizimde yeni)
  useEffect(() => setSc(saved), [JSON.stringify(saved)]);
  // Eski biçimden çevrilmiş tablo, aynen kaydedilmek üzere de "değişmiş" sayılır (yönetici onaylasın).
  const dirty = !same(sc, saved) || !!saved.converted;
  const setC = (i: number, patch: Partial<Criterion>) =>
    setSc({
      ...sc,
      criteria: sc.criteria.map((c, j) => (j === i ? { ...c, ...patch } : c)),
    });
  const setLevel = (i: number, k: number, patch: Partial<Level>) =>
    setC(i, {
      levels: sc.criteria[i].levels.map((l, j) =>
        j === k ? { ...l, ...patch } : l,
      ),
    });
  const L = SCORING_LIMITS;
  const sum = sc.criteria.reduce((a, c) => a + (Number(c.max) || 0), 0);
  // Kaydetmeden önce sunucuyla aynı doğrulama: hata varsa düğme kapalı, iletisi görünür.
  let error = "";
  try {
    validateScoring({ ...sc, converted: undefined });
  } catch (e: any) {
    error = e.message;
  }
  const grades = sortedGrades(sc.grades);
  const usedGrades = new Set(
    (state.settings?.rewards?.rules || [])
      .map((r) => r.minGrade)
      .filter(Boolean) as string[],
  );
  const best = sc.criteria.map((c) => c.levels.length);
  return (
    <section className="panel def-panel" aria-labelledby="def-scoring">
      <div className="section-heading">
        <div>
          <h2 id="def-scoring">
            <Trophy size={18} aria-hidden /> Puan tablosu
          </h2>
          <p className="muted">
            Her ölçütün bir tavan puanı vardır; tavanların toplamı 100'dür.
            Puanlayan her ölçütte bir basamak seçer, toplam puan seçilen
            basamakların puanlarının toplamıdır ve puan sınıfını belirler. Ödül
            kuralları sınıfa ya da puana bağlanır. Tablo değişirse önceki
            puanlar değişmez; verildiği andaki tabloyla saklanır. Bu tablodan
            önceki formülle verilmiş puanlar "eski tablo" diye ayrı
            görünür ve sınıfa girmez.
          </p>
          <details className="import-help">
            <summary>Varsayılan tablo nereden geliyor?</summary>
            <p>
              Tavanlar 40 / 40 / 20: Kaizen Teian değerlendirme tablosunda
              tasarruf ve etkinlik iki kat, yaygınlaştırma bir kat ağırlıklıdır
              (Obara, Lean Construction Institute 2018; kaynak: Kaizen Teian 2,
              JHRA). Etkinin tavanı 40 puan Neagoe ve Klein (2009, s. 364)
              tablosuyla aynıdır. Sınıf sınırları A 85 ve B 70: KalDer Kalite
              Çemberi ve Kaizen Ödülleri (2025) 100 üzerinden puanlar, 70 ve
              üstü saha ziyaretine, 85 ve üstü ödüle hak kazanır. Basamak
              puanları (en düşük 0, eşit aralık) İvme'nin başlangıç
              önerisidir; kurum kendi tablosunu yazar.
            </p>
          </details>
        </div>
      </div>
      {saved.converted && (
        <div className="warning" role="status">
          <AlertTriangle size={20} aria-hidden />
          <div>
            <b>Eski ölçek ve ağırlık tanımınız puan tablosuna çevrildi</b>
            <p>
              Tavan = ağırlık payı, basamaklar 0'dan tavana eşit aralıklı,
              sınıflar varsayılan. Gözden geçirip kaydedin. Bu sürümden önce
              verilen puanlar eski tabloyla kalır.
            </p>
          </div>
        </div>
      )}
      <div className="def-body">
        {sc.criteria.map((c, i) => (
          <fieldset key={c.id || "yeni-" + i} className="score-criterion">
            <legend>
              Ölçüt {i + 1}
              {c.name ? ": " + c.name : ""}
            </legend>
            <div className="score-criterion-head">
              <label className="field compact-field">
                <span>Ölçüt adı</span>
                <input
                  aria-label={"Ölçüt " + (i + 1) + " adı"}
                  value={c.name}
                  maxLength={L.name}
                  onChange={(e) => setC(i, { name: e.target.value })}
                />
              </label>
              <label className="field compact-field">
                <span>Açıklama (puanlayana yardım)</span>
                <input
                  aria-label={"Ölçüt " + (i + 1) + " açıklaması"}
                  value={c.description || ""}
                  maxLength={L.description}
                  onChange={(e) => setC(i, { description: e.target.value })}
                />
              </label>
              <label className="field compact-field score-max">
                <span>Tavan puanı</span>
                <input
                  aria-label={"Ölçüt " + (i + 1) + " tavan puanı"}
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  value={Number.isFinite(c.max) ? c.max : ""}
                  onChange={(e) => {
                    const max = e.target.value === "" ? NaN : Number(e.target.value);
                    setC(i, {
                      max,
                      levels: Number.isFinite(max) && max > 0
                        ? rescale(c.levels, Number(c.max) || 1, max)
                        : c.levels,
                    });
                  }}
                />
              </label>
              <button
                type="button"
                className="icon-button"
                aria-label={"Ölçüt " + (i + 1) + " sil"}
                disabled={sc.criteria.length <= 1}
                onClick={() =>
                  setSc({
                    ...sc,
                    criteria: sc.criteria.filter((_, j) => j !== i),
                  })
                }
              >
                <Trash2 size={14} />
              </button>
            </div>
            <div className="table-scroll">
              <table className="mini-table rule-table score-levels">
                <caption className="sr-only">
                  {"Ölçüt " + (i + 1) + " basamakları"}
                </caption>
                <thead>
                  <tr>
                    <th>Basamak</th>
                    <th>Tanım</th>
                    <th>Puan</th>
                    <th>
                      <span className="sr-only">Sil</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {c.levels.map((l, k) => (
                    <tr key={k}>
                      <td className="muted">{k + 1}</td>
                      <td>
                        <input
                          aria-label={
                            "Ölçüt " + (i + 1) + " basamak " + (k + 1) + " tanımı"
                          }
                          value={l.label}
                          maxLength={L.level}
                          onChange={(e) =>
                            setLevel(i, k, { label: e.target.value })
                          }
                        />
                      </td>
                      <td>
                        <input
                          aria-label={
                            "Ölçüt " + (i + 1) + " basamak " + (k + 1) + " puanı"
                          }
                          type="number"
                          min={0}
                          max={c.max}
                          step={1}
                          // En yüksek basamak tavana eşittir; tavandan değiştirilir.
                          readOnly={k === c.levels.length - 1}
                          value={Number.isFinite(l.points) ? l.points : ""}
                          onChange={(e) =>
                            setLevel(i, k, {
                              points:
                                e.target.value === ""
                                  ? NaN
                                  : Number(e.target.value),
                            })
                          }
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={
                            "Ölçüt " + (i + 1) + " basamak " + (k + 1) + " sil"
                          }
                          disabled={c.levels.length <= 2}
                          onClick={() =>
                            setC(i, {
                              levels: evenly(
                                c.levels.filter((_, j) => j !== k),
                                Number(c.max) || 0,
                              ),
                            })
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="buttons">
              <button
                type="button"
                className="text-button"
                disabled={c.levels.length >= L.levels}
                onClick={() =>
                  setC(i, {
                    levels: evenly(
                      [...c.levels, { label: String(c.levels.length + 1), points: 0 }],
                      Number(c.max) || 0,
                    ),
                  })
                }
              >
                <Plus size={14} /> Basamak ekle
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() =>
                  setC(i, { levels: evenly(c.levels, Number(c.max) || 0) })
                }
              >
                Puanları eşit dağıt
              </button>
            </div>
          </fieldset>
        ))}
        <p className={sum === 100 ? "muted" : "warn-text"} role="status">
          Tavan puanlarının toplamı: {sum} / 100
          {sum === 100 ? "" : " · kaydetmek için toplam 100 olmalı"}
        </p>
        <h3 className="score-subhead">Puan sınıfları</h3>
        <div className="table-scroll">
          <table className="mini-table rule-table score-grades">
            <caption className="sr-only">Puan sınıfları</caption>
            <thead>
              <tr>
                <th>Sınıf</th>
                <th>Alt sınır (puan)</th>
                <th>Aralık</th>
                <th>
                  <span className="sr-only">Sil</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sc.grades.map((g, i) => {
                const pos = grades.indexOf(g);
                const upper = pos > 0 ? grades[pos - 1].min - 1 : 100;
                return (
                  <tr key={i}>
                    <td>
                      <input
                        aria-label={"Sınıf " + (i + 1) + " adı"}
                        value={g.name}
                        maxLength={L.grade}
                        onChange={(e) =>
                          setSc({
                            ...sc,
                            grades: sc.grades.map((x, j) =>
                              j === i ? { ...x, name: e.target.value } : x,
                            ),
                            badgeGrade:
                              sc.badgeGrade === g.name
                                ? e.target.value
                                : sc.badgeGrade,
                          })
                        }
                      />
                    </td>
                    <td>
                      <input
                        aria-label={"Sınıf " + (i + 1) + " alt sınırı"}
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        value={Number.isFinite(g.min) ? g.min : ""}
                        onChange={(e) =>
                          setSc({
                            ...sc,
                            grades: sc.grades.map((x, j) =>
                              j === i
                                ? {
                                    ...x,
                                    min:
                                      e.target.value === ""
                                        ? NaN
                                        : Number(e.target.value),
                                  }
                                : x,
                            ),
                          })
                        }
                      />
                    </td>
                    <td className="muted">
                      {Number.isFinite(g.min) && upper >= g.min
                        ? g.min + "–" + upper
                        : "—"}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={"Sınıf " + (i + 1) + " sil"}
                        disabled={sc.grades.length <= 2 || usedGrades.has(g.name)}
                        title={
                          usedGrades.has(g.name)
                            ? "Bir ödül kuralı bu sınıfı kullanıyor"
                            : undefined
                        }
                        onClick={() =>
                          setSc({
                            ...sc,
                            grades: sc.grades.filter((_, j) => j !== i),
                          })
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <label className="field compact-field">
          <span>"Örnek iyileştirme" rozeti</span>
          <select
            aria-label="Örnek iyileştirme rozeti için en düşük sınıf"
            value={sc.badgeGrade}
            onChange={(e) => setSc({ ...sc, badgeGrade: e.target.value })}
          >
            {grades.map((g) => (
              <option key={g.name} value={g.name}>
                {g.name} ve üstü
              </option>
            ))}
          </select>
        </label>
        <p className="muted">
          Örnek: her ölçütte en yüksek basamak seçilirse puan{" "}
          {scoreTotal(best, sc)}/100 olur. Eski tablo puanlarında rozet için
          önceki kural (80 ve üzeri) geçerlidir.
        </p>
        {error && (
          <p className="warn-text" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="buttons">
        <button
          type="button"
          className="secondary"
          disabled={sc.criteria.length >= L.criteria}
          onClick={() =>
            setSc({
              ...sc,
              criteria: [
                ...sc.criteria,
                {
                  id: "",
                  name: "",
                  max: 10,
                  levels: evenly(
                    [1, 2, 3].map((n) => ({ label: String(n), points: 0 })),
                    10,
                  ),
                },
              ],
            })
          }
        >
          <Plus size={16} /> Ölçüt ekle
        </button>
        <button
          type="button"
          className="secondary"
          disabled={sc.grades.length >= L.grades}
          onClick={() =>
            setSc({
              ...sc,
              grades: [
                ...sc.grades,
                {
                  name: String.fromCharCode(65 + sc.grades.length),
                  min: NaN,
                },
              ],
            })
          }
        >
          <Plus size={16} /> Sınıf ekle
        </button>
        <button
          type="button"
          className="primary"
          disabled={busy || !dirty || !!error}
          onClick={() =>
            command(
              {
                action: "defineScoring",
                scoring: { ...sc, converted: undefined },
              },
              false,
              "Puan tablosu kaydedildi.",
            )
          }
        >
          Kaydet
        </button>
        <button
          type="button"
          className="text-button"
          onClick={() => setSc(DEFAULT_SCORING)}
        >
          Varsayılana dön
        </button>
        {dirty && !error && (
          <span className="muted">Kaydedilmemiş değişiklikler var.</span>
        )}
      </div>
    </section>
  );
}

function TargetDaysSettings({
  state,
  busy,
  command,
}: {
  state: State;
  busy: boolean;
  command: Cmd;
}) {
  const saved = useMemo(
    () =>
      Object.fromEntries(
        TARGET_STAGES.map((st) => [
          st,
          Number((state.settings as any)?.targetDays?.[st]) ||
            DEFAULT_TARGET_DAYS[st],
        ]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız hedef günler içerik olarak değişince
    [JSON.stringify((state.settings as any)?.targetDays)],
  );
  const savedDc = useMemo(
    () => ({
      mode: (state.settings?.dayCount?.mode === "is" ? "is" : "takvim") as DayCountMode,
      holidays: (state.settings?.dayCount?.holidays || []).join("\n"),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız gün sayımı içerik olarak değişince
    [JSON.stringify(state.settings?.dayCount)],
  );
  const [days, setDays] = useState<Record<string, number>>(saved);
  const [dc, setDc] = useState(savedDc);
  useEffect(() => setDays(saved), [saved]);
  useEffect(() => setDc(savedDc), [savedDc]);
  const holidayList = dc.holidays
    .split(/[\s,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  let dcError = "";
  let cleanDc: { mode: DayCountMode; holidays: string[] } = {
    mode: dc.mode,
    holidays: [],
  };
  try {
    cleanDc = validateDayCount({ mode: dc.mode, holidays: holidayList });
  } catch (e: any) {
    dcError = e.message;
  }
  const dirty =
    !same(days, saved) ||
    dc.mode !== savedDc.mode ||
    cleanDc.holidays.join("\n") !== savedDc.holidays;
  // Değişikliğin etkisi: kaç açık öneri gecikmiş sayılacak (şimdi ve kaydedince).
  const open = (state.proposals as Proposal[]).filter(
    (p) => !CLOSED.includes(p.status),
  );
  const lateWith = (
    m: Record<string, number>,
    mode: DayCountMode,
    holidays: string[],
  ) => {
    const h = new Set(holidays);
    return open.filter(
      (p) => m[p.status] && daysBetween(p.stageAt, Date.now(), mode, h) > m[p.status],
    ).length;
  };
  const now = lateWith(
      saved,
      savedDc.mode,
      savedDc.holidays ? savedDc.holidays.split("\n") : [],
    ),
    after = lateWith(days, cleanDc.mode, cleanDc.holidays);
  const unit = dc.mode === "is" ? "iş günü" : "takvim günü";
  const year = new Date().getFullYear();
  return (
    <section className="panel def-panel" aria-labelledby="def-target">
      <div className="section-heading">
        <div>
          <h2 id="def-target">
            <Timer size={18} aria-hidden /> Aşama hedef süreleri
          </h2>
          <p className="muted">
            Gecikme, öneri bu süreden uzun aynı aşamada kalınca başlar; günlük
            gecikme e-postası ve panolar buna göre çalışır. Takvim gününde
            hafta sonu ve tatil de sayılır; iş gününde Cumartesi, Pazar ve
            aşağıdaki tatil günleri sayılmaz. Varsayılan değerler uygulamanın
            başlangıç önerisidir, kurum kendi hedefini yazar.
          </p>
        </div>
      </div>
      <div className="def-body">
        <fieldset className="radio-group day-count">
          <legend>Gün sayımı</legend>
          <label className="checkbox-line">
            <input
              type="radio"
              name="day-count"
              checked={dc.mode === "takvim"}
              onChange={() => setDc({ ...dc, mode: "takvim" })}
            />
            Takvim günü (hafta sonu ve tatil dahil)
          </label>
          <label className="checkbox-line">
            <input
              type="radio"
              name="day-count"
              checked={dc.mode === "is"}
              onChange={() => setDc({ ...dc, mode: "is" })}
            />
            İş günü (Cumartesi, Pazar ve tatiller sayılmaz)
          </label>
        </fieldset>
        {dc.mode === "is" && (
          <label className="field">
            <span>Tatil günleri (YYYY-AA-GG, her satıra bir gün)</span>
            <textarea
              aria-label="Tatil günleri"
              rows={5}
              maxLength={8000}
              value={dc.holidays}
              placeholder={year + "-01-01\n" + year + "-04-23"}
              onChange={(e) => setDc({ ...dc, holidays: e.target.value })}
            />
            <small className="muted">
              Sabit resmî tatiller düğmeyle eklenir. Ramazan ve Kurban Bayramı
              her yıl değişir: günlerini Diyanet İşleri Başkanlığı'nın dini
              günler takviminden ekleyin. Arife (yarım gün) iş günü sayılır.
            </small>
          </label>
        )}
        {dc.mode === "is" && (
          <div className="buttons">
            {[year, year + 1].map((y) => (
              <button
                key={y}
                type="button"
                className="text-button"
                onClick={() =>
                  setDc({
                    ...dc,
                    holidays: [
                      ...new Set([...holidayList, ...fixedHolidays(y)]),
                    ]
                      .sort()
                      .join("\n"),
                  })
                }
              >
                <Plus size={14} /> {y} sabit resmî tatilleri ekle
              </button>
            ))}
          </div>
        )}
        {dcError && (
          <p className="warn-text" role="alert">
            {dcError}
          </p>
        )}
      </div>
      <div className="def-body target-grid">
        {TARGET_STAGES.map((st) => (
          <label key={st} className="field compact-field">
            <span>{st}</span>
            <input
              aria-label={st + " hedef " + unit}
              type="number"
              min={1}
              max={365}
              value={days[st]}
              onChange={(e) =>
                setDays({
                  ...days,
                  [st]: Math.max(1, Number(e.target.value) || 1),
                })
              }
            />
          </label>
        ))}
      </div>
      <div className="buttons">
        <button
          type="button"
          className="primary"
          disabled={busy || !dirty || !!dcError}
          onClick={() =>
            command(
              { action: "defineTargetDays", targetDays: days, dayCount: cleanDc },
              false,
              "Hedef süreler kaydedildi.",
            )
          }
        >
          Kaydet
        </button>
        <button
          type="button"
          className="text-button"
          onClick={() => setDays({ ...DEFAULT_TARGET_DAYS })}
        >
          Varsayılana dön
        </button>
        {dirty && !dcError && (
          <span className={after > now ? "warn-text" : "muted"} role="status">
            Bu değişiklikle gecikmiş açık öneri {now} → {after}
            {after > now
              ? " (artacak; ilgili kişilere ertesi sabah e-posta gider)"
              : ""}
            .
          </span>
        )}
      </div>
    </section>
  );
}

export default function DefinitionLists({
  state,
  busy,
  command,
}: {
  state: State;
  busy: boolean;
  command: Cmd;
}) {
  return (
    <>
      {(Object.keys(LIST_META) as ListKey[]).map((k) => (
        <ListSettings
          key={k}
          k={k}
          state={state}
          busy={busy}
          command={command}
        />
      ))}
      <ScoringSettings state={state} busy={busy} command={command} />
      <TargetDaysSettings state={state} busy={busy} command={command} />
    </>
  );
}
