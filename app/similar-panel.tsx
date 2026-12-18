"use client";
// Benzer öneriler listesi: ön değerlendirmede önerinin altında ve çalışan gönderim öncesinde gösterilir.
// Uyarı amaçlıdır; gönderimi ya da değerlendirmeyi durdurmaz. Mükerrer kararını insan verir.
import React, { useEffect, useState } from "react";
import { Copy, ExternalLink, FileText, Layers, ThumbsUp } from "lucide-react";

export type SimilarItem = {
  id: string;
  title: string;
  operation: string;
  status: string;
  created: string;
  score: number;
  shared: string[];
  sameOperation: boolean;
  canOpen: boolean;
  /** Yalnız karar veren kişiye gelir: karşılaştırmak için benzer önerinin metni. */
  problem?: string;
  solution?: string;
  rejectReason?: string;
  /** Fikre destek: yalnızca sayı ve görüntüleyenin kendi durumu gelir (kimlik gelmez). */
  endorseCount?: number;
  endorsedByMe?: boolean;
  canEndorse?: boolean;
};

type Props = {
  /** Kayıtlı öneri için id; gönderim öncesi kontrol için form alanları. */
  id?: string;
  draft?: { title: string; problem: string; solution: string; operation: string; category: string };
  onOpen?: (id: string) => void;
  onDuplicate?: (item: SimilarItem) => void;
  /** Fikre destek ver / geri al; başarılıysa true döner. */
  onEndorse?: (id: string, on: boolean) => Promise<boolean>;
  compact?: boolean;
};

// Benzerinden geri dönünce liste yeniden aranırken ekran boşalıp kaymasın.
const seen = new Map<string, SimilarItem[]>();

export default function SimilarPanel({ id, draft, onOpen, onDuplicate, onEndorse, compact }: Props) {
  const [items, setItems] = useState<SimilarItem[] | null>(() => (id && seen.get(id)) || null);
  const key = id || JSON.stringify(draft);
  const [openId, setOpenId] = useState("");
  const [pending, setPending] = useState("");
  const endorse = async (x: SimilarItem) => {
    if (!onEndorse || pending) return;
    const on = !x.endorsedByMe;
    setPending(x.id);
    const ok = await onEndorse(x.id, on);
    setPending("");
    if (ok)
      setItems((list) =>
        (list || []).map((i) =>
          i.id === x.id
            ? { ...i, endorsedByMe: on, endorseCount: Math.max(0, (i.endorseCount || 0) + (on ? 1 : -1)) }
            : i,
        ),
      );
  };
  useEffect(() => {
    let alive = true;
    setItems((id && seen.get(id)) || null);
    const req = id
      ? fetch("/api/similar?id=" + encodeURIComponent(id), { cache: "no-store" })
      : fetch("/api/similar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        });
    req
      .then((r) => r.json())
      .then((b: any) => {
        if (!alive) return;
        if (id) seen.set(id, b.items || []);
        setItems(b.items || []);
      })
      .catch(() => alive && setItems([]));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- anahtar (kimlik ya da taslak içeriği) değişince istek atılır
  }, [key]);

  if (items === null) return <p className="muted similar-loading">Benzer öneriler aranıyor…</p>;
  if (!items.length)
    return compact ? null : (
      <section className="similar-panel empty-similar" aria-label="Benzer öneriler">
        <h4>
          <Layers size={16} /> Benzer öneri bulunamadı
        </h4>
      </section>
    );
  return (
    <section className="similar-panel" aria-labelledby={"similar-" + (id || "draft")}>
      <h4 id={"similar-" + (id || "draft")}>
        <Layers size={16} /> {compact ? "Buna benzer öneriler var" : "Benzer öneriler"} <small>{items.length}</small>
      </h4>
      {compact && (
        <p className="muted">
          Aynı konu daha önce önerilmiş olabilir. Aynı fikirse onu destekleyebilirsin; farklıysa yine de gönder,
          değerlendirici karar verir.
        </p>
      )}
      <ul>
        {items.map((x) => (
          <li key={x.id}>
            <div className="similar-main">
              <small>
                {x.id} · {x.operation} · {x.status}
              </small>
              <b>{x.title}</b>
              {!compact && (
                <small className="similar-reason">
                  Ortak kelimeler: {x.shared.join(", ") || "—"}
                  {x.sameOperation ? " · aynı bölüm" : ""} · benzerlik %{Math.round(x.score * 100)}
                </small>
              )}
            </div>
            {onEndorse && x.canEndorse && (
              <div className="similar-actions">
                <button
                  type="button"
                  className={"text-button endorse-button" + (x.endorsedByMe ? " on" : "")}
                  aria-pressed={!!x.endorsedByMe}
                  disabled={pending === x.id}
                  onClick={() => endorse(x)}
                >
                  <ThumbsUp size={14} aria-hidden="true" /> {x.endorsedByMe ? "Destekledin" : "Destekle"}
                  {(x.endorseCount || 0) > 0 && <small>{x.endorseCount}</small>}
                </button>
              </div>
            )}
            {!compact && (
              <div className="similar-actions">
                {x.problem ? (
                  <button
                    type="button"
                    className="text-button"
                    aria-expanded={openId === x.id}
                    onClick={() => setOpenId(openId === x.id ? "" : x.id)}
                  >
                    <FileText size={14} /> {openId === x.id ? "Gizle" : "Oku"}
                  </button>
                ) : (
                  x.canOpen &&
                  onOpen && (
                    <button type="button" className="text-button" onClick={() => onOpen(x.id)}>
                      <ExternalLink size={14} /> Aç
                    </button>
                  )
                )}
                {onDuplicate && x.status !== "Reddedildi" && (
                  <button type="button" className="text-button" onClick={() => onDuplicate(x)}>
                    <Copy size={14} /> Mükerrer işaretle
                  </button>
                )}
              </div>
            )}
            {!compact && openId === x.id && (
              <div className="similar-content">
                <small>Mevcut durum / problem</small>
                <p>{x.problem}</p>
                <small>Çözüm önerisi</small>
                <p>{x.solution}</p>
                {x.rejectReason && (
                  <>
                    <small>Ret nedeni</small>
                    <p>{x.rejectReason}</p>
                  </>
                )}
                {x.canOpen && onOpen && (
                  <button type="button" className="text-button" onClick={() => onOpen(x.id)}>
                    <ExternalLink size={14} /> Tüm kaydı aç
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Kabul penceresinde: aynı bölümde çok benzer öneri varsa "neden farklı" yazılmadan kabul edilmez (sunucu da denetler). */
export function DuplicateGate({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const [items, setItems] = useState<{ id: string; title: string; status: string }[]>([]);
  useEffect(() => {
    let alive = true;
    fetch("/api/similar?id=" + encodeURIComponent(id), { cache: "no-store" })
      .then((r) => r.json())
      .then((b: any) => alive && setItems(b.blocking || []))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id]);
  if (!items.length) return null;
  return (
    <div className="duplicate-gate">
      <div className="warning">
        <Copy size={18} aria-hidden="true" />
        <span>
          <b>Aynı bölümde çok benzer öneri var.</b> Aynı konuysa bu pencereyi kapatıp “Mükerrer işaretle” ile bağla.
        </span>
      </div>
      <ul>
        {items.map((x) => (
          <li key={x.id}>
            <small>
              {x.id} · {x.status}
            </small>{" "}
            <b>{x.title}</b>
          </li>
        ))}
      </ul>
      <label className="field">
        <span>Farklıysa nedeni *</span>
        <textarea
          rows={2}
          required
          minLength={5}
          maxLength={500}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Örn. O öneri raf etiketi içindi, bu palet etiketi için."
        />
      </label>
    </div>
  );
}
