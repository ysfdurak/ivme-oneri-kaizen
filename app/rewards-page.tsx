"use client";
import { getLocale, intlLocale, translate } from "../lib/i18n";
// Ödüller (ödül sorumlusu / İK ve sistem yöneticisi): puanlamadan sonra otomatik oluşan ödül kayıtları.
// Onayla (değeri gerekçeyle değiştirerek), reddet ya da onaylananı bordro dönemiyle "ödendi" işaretle.
// Maaş bilgisi tutulmaz: "0,5 brüt maaş" talimattır, tutarı İK kendi sisteminde hesaplar.
import React, { useEffect, useMemo, useState } from "react";
import { Download, Gift } from "lucide-react";
import type { Proposal, User } from "../lib/model";
import { currency, gainFigures, trGunuIso } from "../lib/model";
import { kurulumGunu } from "../lib/saat-dilimi.mjs";
import { REWARD_STATUSES, Reward, rewardText } from "../lib/rewards";
import { excelIndir } from "./excel-indir";
import { hataMetni } from "../lib/hata-metni";

/** Karar bekleyen ve onaylananlar her zaman eldedir; bunlar büyük kurumda sayfa sayfa gelir. */
const SONUCLANMIS = ["Ödendi", "Reddedildi", "İptal edildi"];
const SAYFA = 50;
type Props = {
  /** Büyük kurumda sonuçlanmış ödüllerin durum başına sayısı. */
  eskiler?: Record<string, number>;
  getir?: (
    durum: string,
    son: { created: string; id: string } | null,
    adet: number,
  ) => Promise<{ oduller: Reward[]; oneriler: Proposal[]; bitti: boolean }>;
  rewards: Reward[];
  proposals: Proposal[];
  users: User[];
  busy: boolean;
  command: (data: any, close?: boolean, success?: string) => Promise<any>;
  onOpen: (proposalId: string) => void;
};

const money = (n: number) =>
  currency() + n.toLocaleString(intlLocale(), { maximumFractionDigits: 0 });
const thisMonth = () => kurulumGunu().slice(0, 7);
/** Sunucuyla aynı sınır (lib/workflow.ts › rewardPaid): bordro dönemi en çok bir ay ileri. */
const nextMonth = () => {
  const [y, m] = thisMonth().split("-").map(Number);
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
};

export default function RewardsPage({
  rewards,
  proposals,
  users,
  busy,
  command,
  onOpen,
  eskiler,
  getir,
}: Props) {
  const [tab, setTab] = useState<string>("Onay bekliyor");
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState<{
    total: string;
    reason: string;
    period: string;
  }>({
    total: "",
    reason: "",
    period: thisMonth(),
  });
  const who = (id: string) => users.find((u) => u.id === id);
  // Büyük kurumda sonuçlanmış ödüller açılışta gelmez; seçilen sekmeninkiler sayfa sayfa istenir (lib/veri/arsiv.ts).
  const [inen, setInen] = useState<Record<string, { oduller: Reward[]; oneriler: Proposal[]; bitti: boolean }>>({});
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState("");
  const [bagli, setBagli] = useState(eskiler);
  if (bagli !== eskiler) {
    setBagli(eskiler);
    setInen({});
  }
  const uzak = !!eskiler && SONUCLANMIS.includes(tab);
  const sayfaGetir = async (st: string, adet: number, once = inen[st]) => {
    const b = await getir!(st, once?.oduller.at(-1) || null, adet);
    return {
      oduller: [...(once?.oduller || []), ...b.oduller],
      oneriler: [...(once?.oneriler || []), ...b.oneriler],
      bitti: b.bitti,
    };
  };
  const dahaFazla = async () => {
    setYukleniyor(true);
    setHata("");
    try {
      const y = await sayfaGetir(tab, SAYFA);
      setInen((o) => ({ ...o, [tab]: y }));
    } catch (e) {
      setHata(hataMetni(e));
    } finally {
      setYukleniyor(false);
    }
  };
  useEffect(() => {
    if (uzak && eskiler![tab] && !inen[tab] && !yukleniyor && !hata) dahaFazla();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sekme açılınca ilk sayfa bir kez istenir
  }, [uzak, tab, inen, hata]);
  const eldeki = useMemo(
    () => new Map([...Object.values(inen).flatMap((x) => x.oneriler), ...proposals].map((p) => [p.id, p])),
    [proposals, inen],
  );
  const prop = (id: string) => eldeki.get(id);
  const [gorunen, setGorunen] = useState(SAYFA);
  const hepsi = useMemo(
    () =>
      uzak
        ? inen[tab]?.oduller || []
        : rewards.filter((r) => r.status === tab).sort((a, b) => b.created.localeCompare(a.created) || (a.id < b.id ? 1 : -1)),
    [rewards, tab, uzak, inen],
  );
  const list = uzak ? hepsi : hepsi.slice(0, gorunen);
  const count = (st: string) =>
    eskiler && SONUCLANMIS.includes(st) ? eskiler[st] || 0 : rewards.filter((r) => r.status === st).length;
  const start = (r: Reward) => {
    setOpen(r.id);
    setForm({ total: String(r.total), reason: "", period: thisMonth() });
  };
  const [listeDonemi, setListeDonemi] = useState(thisMonth());
  const exportPayroll = async () => {
    // Bordro listesi ödenenlerin hepsini içerir: inmemiş sayfalar önce tamamlanır, eksik dosya verilmez.
    let odenen = rewards.filter((r) => r.status === "Ödendi");
    const baslik = new Map([...eldeki].map(([id, p]) => [id, p.title]));
    if (eskiler?.["Ödendi"]) {
      setYukleniyor(true);
      setHata("");
      try {
        let y = inen["Ödendi"];
        while (!y?.bitti) y = await sayfaGetir("Ödendi", 1000, y);
        odenen = y.oduller;
        y.oneriler.forEach((p) => baslik.set(p.id, p.title));
      } catch (e) {
        setHata(hataMetni(e));
        return;
      } finally {
        setYukleniyor(false);
      }
    }
    // Ödenecekler ile ödenmişler ayrı sayfada: aynı listede duran eski ödeme bordroya ikinci kez girebilirdi (kör test, 29 Aralık 2026).
    const satirlar = (liste: Reward[], donem: boolean) => [
      ["Ödül no", "Öneri no", "Öneri", "Ad soyad", "Kullanıcı adı", "Departman", "Ödül", "Ödül türü", "Kişi başı değer", ...(donem ? ["Bordro dönemi"] : [])],
      ...liste.flatMap((r) =>
        r.recipients.map((x) => [
          r.id,
          r.proposalId,
          baslik.get(r.proposalId) || "",
          who(x.userId)?.name || (x.userId === "anonim" ? "Öneren (anonim)" : x.userId),
          who(x.userId)?.username || "",
          who(x.userId)?.department || "",
          r.ruleLabel,
          r.kind === "salary" ? "Brüt maaş katı" : r.kind === "gift" ? "Hediye / belge" : "Tutar (" + currency() + ")",
          r.kind === "gift" ? "" : Number(x.value),
          ...(donem ? [r.payrollPeriod || ""] : []),
        ]),
      ),
    ];
    excelIndir("ivme-odul-bordro-" + listeDonemi, [
      { ad: "Ödenecek", satirlar: satirlar(rewards.filter((r) => r.status === "Onaylandı"), false) },
      { ad: listeDonemi + " ödenen", satirlar: satirlar(odenen.filter((r) => r.payrollPeriod === listeDonemi), true) },
    ]);  };

  return (
    <div className="rewards-page">
      <div className="page-heading">
        <div>
          <h1>
            Ödüller<span className="mint-dot">.</span>
          </h1>
          <p>
            Puanlanan önerilerin ödül kararı. Onaylanan ödüller bordro döneminde
            ek ödeme olarak verilir. Maaş bilgisi İvme'de tutulmaz; "brüt maaş"
            ödülünün tutarını bordro sistemi hesaplar.
          </p>
        </div>
        <label className="field compact-field bordro-donemi">
          <span>Liste dönemi</span>
          <input type="month" max={nextMonth()} value={listeDonemi} onChange={(e) => setListeDonemi(e.target.value || thisMonth())} />
        </label>
        <button
          className="secondary"
          onClick={exportPayroll}
          disabled={yukleniyor || (!count("Onaylandı") && !count("Ödendi"))}
        >
          <Download size={16} /> Bordro listesi (Excel)
        </button>
      </div>

      <div className="segmented" role="tablist" aria-label="Ödül durumu">
        {REWARD_STATUSES.map((st) => (
          <button
            key={st}
            role="tab"
            aria-selected={tab === st}
            className={tab === st ? "active" : ""}
            onClick={() => {
              setTab(st);
              setGorunen(SAYFA);
              setHata("");
            }}
          >
            {st} <small>{count(st)}</small>
          </button>
        ))}
      </div>

      {hata && (
        <div className="error" role="alert">
          {hata}{" "}
          <button className="text-button" onClick={() => setHata("")}>
            Yeniden dene
          </button>
        </div>
      )}
      {!list.length && yukleniyor ? (
        <div className="panel empty" role="status">
          <p>Ödüller yükleniyor…</p>
        </div>
      ) : !list.length ? (
        <div className="panel empty">
          <Gift size={28} aria-hidden />
          <p>Bu durumda ödül kaydı yok.</p>
        </div>
      ) : (
        <ul className="reward-list">
          {list.map((r) => {
            const p = prop(r.proposalId);
            const g =
              p?.gain && p.gain.valid !== false ? gainFigures(p.gain) : null;
            return (
              <li key={r.id} className="panel reward-card">
                <div className="reward-head">
                  <div>
                    <small>
                      {r.id} · {trGunuIso(r.created)}
                    </small>
                    <h2>
                      <button
                        className="text-button"
                        onClick={() => onOpen(r.proposalId)}
                      >
                        {r.proposalId} · {p?.title || "Öneri"}
                      </button>
                    </h2>
                    <p className="muted">
                      {p?.operation} · Puan <b>{r.basis.score}</b>
                      {r.basis.grade ? " · Sınıf " + r.basis.grade : ""}
                      {r.basis.period ? " · " + r.basis.period + " kazanç" : ""}
                      {g && g.annual > 0 && (
                        <>
                          {" "}
                          · İlk yıl net kazanç <b>{money(r.basis.net)}</b>
                        </>
                      )}
                      {p?.gain?.type &&
                        p.gain.type !== "Parasal" &&
                        " · " + p.gain.type + " iyileştirmesi"}
                    </p>
                  </div>
                  <div className="reward-value">
                    <b>{r.ruleLabel}</b>
                    {/* Hediyede değer adın kendisidir; "Teşekkür belgesi" alt alta iki kez yazıyordu. */}
                    {r.kind !== "gift" && <span>{rewardText(r.kind, r.total, r.ruleLabel)}</span>}
                  </div>
                </div>
                <table className="mini-table">
                  <caption className="sr-only">Ödül alacak kişiler</caption>
                  <thead>
                    <tr>
                      <th>Kişi</th>
                      <th>Departman</th>
                      <th>Kişi başı</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.recipients.map((x) => (
                      <tr key={x.userId}>
                        <td>
                          {who(x.userId)?.name || (x.userId === "anonim" ? "Öneren (anonim)" : x.userId)}
                          {who(x.userId)?.active === 0 && " (pasif)"}
                          {p?.anonymous && " · anonim önerdi"}
                        </td>
                        <td>{who(x.userId)?.department || "—"}</td>
                        <td>{rewardText(r.kind, x.value, r.ruleLabel)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {r.note && <p className="reward-note">Not: {r.note}</p>}
                {r.status === "Ödendi" && (
                  <p className="muted">
                    Bordro dönemi {r.payrollPeriod} ·{" "}
                    {who(r.paidBy || "")?.name}
                  </p>
                )}
                {r.decidedBy && r.status !== "Ödendi" && (
                  <p className="muted">
                    Karar: {who(r.decidedBy)?.name} ·{" "}
                    {r.decidedAt ? trGunuIso(r.decidedAt) : null}
                  </p>
                )}

                {["Onay bekliyor", "Onaylandı"].includes(r.status) &&
                  (open === r.id ? (
                    <form
                      className="reward-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                      }}
                    >
                      {r.status === "Onay bekliyor" ? (
                        <>
                          {r.kind !== "gift" && (
                            <label className="field">
                              <span>
                                {r.kind === "salary"
                                  ? "Toplam maaş katı"
                                  : "Toplam tutar (₺)"}
                              </span>
                              <input
                                type="number"
                                min={0}
                                step={r.kind === "salary" ? 0.05 : 100}
                                value={form.total}
                                onChange={(e) =>
                                  setForm({ ...form, total: e.target.value })
                                }
                              />
                            </label>
                          )}
                          <label className="field wide">
                            <span>
                              Gerekçe (değer değişirse ya da reddedilirse
                              zorunlu)
                            </span>
                            <input
                              value={form.reason}
                              maxLength={400}
                              onChange={(e) =>
                                setForm({ ...form, reason: e.target.value })
                              }
                            />
                          </label>
                          <div className="buttons">
                            <button
                              type="button"
                              className="primary"
                              disabled={busy}
                              onClick={async () => {
                                const ok = await command(
                                  {
                                    action: "rewardDecide",
                                    rewardId: r.id,
                                    decision: "approve",
                                    total:
                                      r.kind === "gift"
                                        ? undefined
                                        : Number(form.total),
                                    reason: form.reason,
                                  },
                                  false,
                                  "Ödül onaylandı.",
                                );
                                if (ok) setOpen(null);
                              }}
                            >
                              Onayla
                            </button>
                            <button
                              type="button"
                              className="secondary danger-text"
                              disabled={busy}
                              onClick={async () => {
                                const ok = await command(
                                  {
                                    action: "rewardDecide",
                                    rewardId: r.id,
                                    decision: "reject",
                                    reason: form.reason,
                                  },
                                  false,
                                  "Ödül verilmedi olarak kaydedildi.",
                                );
                                if (ok) setOpen(null);
                              }}
                            >
                              Reddet
                            </button>
                            <button
                              type="button"
                              className="text-button"
                              onClick={() => setOpen(null)}
                            >
                              Vazgeç
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <label className="field">
                            <span>Bordro dönemi</span>
                            <input
                              type="month"
                              max={nextMonth()}
                              value={form.period}
                              onChange={(e) =>
                                setForm({ ...form, period: e.target.value })
                              }
                            />
                          </label>
                          <div className="buttons">
                            <button
                              type="button"
                              className="primary"
                              disabled={busy}
                              onClick={async () => {
                                const ok = await command(
                                  {
                                    action: "rewardPaid",
                                    rewardId: r.id,
                                    period: form.period,
                                  },
                                  false,
                                  "Ödendi olarak işaretlendi.",
                                );
                                if (ok) setOpen(null);
                              }}
                            >
                              Ödendi işaretle
                            </button>
                            <button
                              type="button"
                              className="text-button"
                              onClick={() => setOpen(null)}
                            >
                              Vazgeç
                            </button>
                          </div>
                        </>
                      )}
                    </form>
                  ) : (
                    <div className="buttons">
                      <button className="primary" onClick={() => start(r)}>
                        {r.status === "Onay bekliyor"
                          ? "Karar ver"
                          : "Ödendi işaretle"}
                      </button>
                    </div>
                  ))}
              </li>
            );
          })}
        </ul>
      )}
      {list.length > 0 && list.length < count(tab) && (
        <div className="buttons odul-devami">
          <span className="muted">
            {`${list.length.toLocaleString(intlLocale())} / ${count(tab).toLocaleString(intlLocale())} ödül gösteriliyor`}
          </span>
          <button
            className="secondary"
            disabled={yukleniyor}
            onClick={() => (uzak ? dahaFazla() : setGorunen(gorunen + SAYFA))}
          >
            Daha fazla göster
          </button>
        </div>
      )}
    </div>
  );
}
