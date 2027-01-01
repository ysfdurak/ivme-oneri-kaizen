"use client";
import { translate } from "../lib/i18n";
import ProposalImport from "./proposal-import";
import { GainCheckPanel } from "./gain-check-settings";
// Tanımlar (yalnız sistem yöneticisi): bölümler, lokasyonlar, organizasyon hiyerarşisi, destek birimleri, kurum adı.
// Organizasyon: Departman → Müdürlük → (Direktörlük) → (Genel Müdürlük). Üst iki seviye isteğe bağlı açılır.
import { UygulaCubugu, listeFarki, useOtomatikKayit, useTaslak } from "./otomatik-kayit";
import { adAnahtari, adDuzelt } from "../lib/model";
import React, { useState } from "react";
import {
  Building2,
  ChevronDown,
  Layers,
  MapPin,
  Network,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import { CURRENCIES, OrgDefinitions, State, User } from "../lib/model";
import NotifySettings from "./notify-settings";
import QrSheet from "./qr-sheet";
import CampaignSettings from "./campaign-settings";
import RewardSettings from "./reward-settings";
import { ListSettings, ScoringSettings, TargetDaysSettings } from "./definition-lists";
import KurulumAyar from "./kurulum-ayar";
import IlkKurulum from "./ilk-kurulum";

type Props = {
  state: State;
  users: User[];
  busy: boolean;
  who: (id: string) => string;
  command: (data: any, close?: boolean, success?: string) => Promise<any>;
  openModal: (type: string, data?: any) => void;
  orgName: string;
  alert: (m: string) => void;
  /** Kurulu paket: "ai" ise yapay zekâ (MCP) ayarı görünür. */
  edition?: string;
  refresh?: () => any;
  /** Sayfaya git (ilk kurulum listesindeki düğmeler için). */
  go?: (page: string) => void;
};

const emptyOrg: OrgDefinitions = {
  departments: [],
  directorates: [],
  divisions: [],
  groups: [],
  levels: { division: false, group: false },
};

// Bir seviyedeki satırları (ad + üst birim) düzenleyen tablo. Bileşen dışında tanımlıdır ki yazarken odak kaybolmasın.
function LevelTable<T extends { name: string }>({
  title,
  rows,
  parentKey,
  parentLabel,
  parents,
  onChange,
  note,
  lockRow,
}: {
  title: string;
  rows: T[];
  parentKey?: keyof T;
  parentLabel?: string;
  parents?: string[];
  onChange: (rows: T[]) => void;
  note?: (r: T) => string;
  lockRow?: (r: T) => string | null;
}) {
  return (
    <div className="level-table">
      <h3>{title}</h3>
      <table className="mini-table">
        <thead>
          <tr>
            <th>Ad</th>
            {parentKey && <th>{parentLabel}</th>}
            <th>
              <span className="sr-only">İşlem</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            // Aynı adla iki satır varsa fazlası silinebilir: kullanıcıya bağlı olan, kalan satırdır (kör test, 29 Aralık 2026).
            const lock = rows.some((x, j) => j !== i && adAnahtari(x.name) === adAnahtari(r.name)) ? null : lockRow?.(r);
            return (
              <tr key={i}>
                <td>
                  <input
                    aria-label={title + " adı"}
                    value={r.name}
                    maxLength={80}
                    onChange={(e) =>
                      onChange(
                        rows.map((x, j) =>
                          j === i ? { ...x, name: e.target.value } : x,
                        ),
                      )
                    }
                  />
                  {note && r.name && <small className="cell-sub">{note(r)}</small>}
                  {lock && <small className="cell-sub">{lock}</small>}
                </td>
                {parentKey && (
                  <td data-baslik={parentLabel}>
                    <select
                      aria-label={r.name + " · " + parentLabel}
                      value={String(r[parentKey] || "")}
                      onChange={(e) =>
                        onChange(
                          rows.map((x, j) =>
                            j === i ? { ...x, [parentKey]: e.target.value } : x,
                          ),
                        )
                      }
                    >
                      <option value="">Seç…</option>
                      {(parents || []).map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </td>
                )}
                <td>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={r.name + " satırını sil"}
                    title={lock || "Sil"}
                    disabled={!!lock}
                    onClick={() => onChange(rows.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button
        type="button"
        className="text-button"
        onClick={() =>
          onChange([
            ...rows,
            { name: "", ...(parentKey ? { [parentKey]: "" } : {}) } as any,
          ])
        }
      >
        <Plus size={15} /> {title} ekle
      </button>
    </div>
  );
}

/** Açık bölümler, başka ekrana gidip dönünce de açık kalır. */
const ACIK = new Set<string>();
/** Tanımlar'ın ana başlığı (grup) ya da alt bölümü: tıklanınca altında açılır (kullanıcı kararı 29 Aralık 2026: tek sayfada
 * 25 bölüm, masaüstünde 19, telefonda 35 ekran boyuydu). */
function Acilir({ id, ad, ozet, grup, children }: { id: string; ad: string; ozet?: string; grup?: boolean; children: React.ReactNode }) {
  const [acik, setAcik] = useState(ACIK.has(id));
  return (
    <details
      id={id}
      className={grup ? "tanim-grup" : "tanim-alt"}
      open={acik}
      onToggle={(e) => {
        if (e.target !== e.currentTarget) return;
        const a = e.currentTarget.open;
        if (a) ACIK.add(id);
        else ACIK.delete(id);
        setAcik(a);
      }}
    >
      <summary>
        <b>{ad}</b>
        {ozet && <small>{ozet}</small>}
        <ChevronDown size={18} aria-hidden />
      </summary>
      <div className="tanim-ic">{children}</div>
    </details>
  );
}
/** Kapalı bölümdeki bir ayara gider: üstündeki başlıkları açar, sonra kaydırır. */
export function tanimaGit(id: string) {
  const e = document.getElementById(id);
  if (!e) return;
  for (let d: Element | null | undefined = e.closest("details"); d; d = d.parentElement?.closest("details")) (d as HTMLDetailsElement).open = true;
  requestAnimationFrame(() => e.scrollIntoView({ behavior: "smooth", block: "start" }));
}

export default function DefinitionsPage({
  state,
  users,
  busy,
  who,
  command,
  openModal,
  orgName,
  alert,
  edition,
  refresh,
  go,
}: Props) {
  const kayitliOrg = state.settings?.org || emptyOrg;
  const orgT = useTaslak<OrgDefinitions>("org", kayitliOrg, (x) =>
    command({ action: "defineOrg", org: x }, false, "Organizasyon yapısı kaydedildi."),
  );
  const org = orgT.deger;
  const edit = orgT.setDeger;
  const orgFarki = [
    ...(["division", "group"] as const)
      .filter((k) => org.levels[k] !== kayitliOrg.levels[k])
      .map((k) => (k === "division" ? "Direktörlük seviyesi" : "Genel müdürlük seviyesi") + (org.levels[k] ? " açılacak" : " kapanacak")),
    ...listeFarki("Departman", kayitliOrg.departments, org.departments, (x) => x.name, (x) => x.directorate || translate("bağlı değil")),
    ...listeFarki("Müdürlük", kayitliOrg.directorates, org.directorates, (x) => x.name, (x) => x.division || translate("bağlı değil")),
    ...listeFarki("Direktörlük", kayitliOrg.divisions, org.divisions, (x) => x.name, (x) => x.group || translate("bağlı değil")),
    ...listeFarki("Genel müdürlük", kayitliOrg.groups, org.groups, (x) => x, () => ""),
  ];
  const lok = useOtomatikKayit<string[]>("lokasyon", state.settings?.locations || [], () => true, (x) =>
    command({ action: "defineLocations", locations: x }, false, ""),
  );
  const locations = lok.deger;
  const [newLocation, setNewLocation] = useState("");
  const [lokUyari, setLokUyari] = useState("");
  // Satır satır tutulur: iki sekmede eklenen gruplar birleşsin (tek metinken ötekinin satırı siliniyordu).
  const { deger: esanlam, setDeger: setEsanlam, kap: esKap, cubuk: esCubuk } = useOtomatikKayit<string[]>("esanlam", (state.settings?.synonyms || []).map((x: string[]) => x.join(", ")), () => true, (x) =>
    command(
      {
        action: "defineSynonyms",
        synonyms: x
          .map((line) => line.split(",").map((w) => w.trim()).filter(Boolean))
          .filter((g) => g.length >= 2),
      },
      false,
      "",
    ),
  );
  const bolumKullanimi = (op: string) =>
    state.proposals.filter((p) => p.operation === op).length;
  const usersIn = (dept: string) =>
    users.filter((u) => u.department === dept && u.active !== 0).length;
  const sortTr = (a: string, b: string) => a.localeCompare(b, "tr");

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">AYARLAR</span>
          <h1>
            Tanımlar<span className="mint-dot">.</span>
          </h1>
          <p>
            Bölümler, lokasyonlar, organizasyon yapısı ve destek birimleri.
            Formlardaki listeler buradan gelir.
          </p>
        </div>
      </div>

      {go && (
        <IlkKurulum
          state={state}
          users={users}
          go={go}
          kurumAc={() => openModal("org", { orgName: state.settings?.orgName || "" })}
        />
      )}

      <Acilir id="g-yerler" grup ad="Bölümler ve yerler" ozet="Bölüm, lokasyon, destek birimi, kurum adı, QR">
        <Acilir id="tanim-bolumler" ad="Bölümler" ozet={state.operations.length + " bölüm"}>
          <section className="panel def-panel">
        <div className="section-heading">
          <div>
            <h2>
              <Building2 size={18} /> Bölümler
            </h2>
            <p>
              Önerinin yönlendirildiği iş alanları. Her bölümün tek sorumlusu
              Atama matrisi'nde belirlenir. Önerisi olan bölüm silinmez, başka
              bölümle birleştirilir.
            </p>
          </div>
          <button
            className="secondary"
            onClick={() => openModal("operation", { operation: "" })}
          >
            <Plus size={17} /> Bölüm ekle
          </button>
        </div>
        <div className="def-grid">
          {state.matrix.map((r) => (
            <div key={r.operation} className="def-item">
              <b>{r.operation}</b>
              <small>{r.operationOwner ? "Sorumlu: " + who(r.operationOwner) : "Sorumlu bekliyor"}</small>
              {/* Yanlış eklenen bölüm silinir; önerisi olan bölüm Atama matrisi'nden birleştirilir. */}
              {bolumKullanimi(r.operation) ? (
                <small className="muted">{bolumKullanimi(r.operation)} öneri</small>
              ) : (
                <button
                  type="button"
                  className="text-button danger-text"
                  disabled={busy}
                  onClick={() => command({ action: "removeOperation", operation: r.operation }, false, "Bölüm silindi.")}
                >
                  <Trash2 size={14} /> Sil
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
        </Acilir>
        <Acilir id="tanim-lokasyonlar" ad="Lokasyonlar" ozet={locations.length + " lokasyon"}>
          <section className="panel def-panel">
        <div className="section-heading">
          <div>
            <h2>
              <MapPin size={18} /> Lokasyonlar
            </h2>
            <p>
              Öneri formunda "Lokasyon" listesi ve panodaki lokasyon raporu
              bunları kullanır. Boşsa alan gösterilmez.
            </p>
          </div>
          {lok.cubuk}
        </div>
        <div className="chip-list">
          {locations.map((x) => (
            <span key={x} className="person-chip">
              {x}
              <button
                type="button"
                aria-label={x + " lokasyonunu kaldır"}
                onClick={() => {
                  lok.setDeger(locations.filter((y) => y !== x));
                }}
              >
                ×
              </button>
            </span>
          ))}
          {!locations.length && (
            <span className="muted">Henüz lokasyon yok.</span>
          )}
        </div>
        <form
          className="inline-add"
          onSubmit={(e) => {
            e.preventDefault();
            const v = adDuzelt(newLocation, 80);
            const ayni = locations.find((x) => adAnahtari(x) === adAnahtari(v));
            setLokUyari(ayni ? "Bu lokasyon zaten var: " + ayni : "");
            if (v && !ayni) lok.setDeger([...locations, v].sort(sortTr));
            if (!ayni) setNewLocation("");
            // Odak kutuda kalırsa kayıt yazının bitmesini beklerdi.
            (document.activeElement as HTMLElement | null)?.blur();
          }}
        >
          <input
            aria-label="Yeni lokasyon"
            placeholder="Örn. Rampa 3, A blok, Hat 2"
            maxLength={80}
            value={newLocation}
            onChange={(e) => setNewLocation(e.target.value)}
          />
          <button className="secondary" type="submit">
            <Plus size={15} /> Ekle
          </button>
        </form>
        {lokUyari && <p className="warn-text" role="alert">{lokUyari}</p>}
      </section>
        </Acilir>
        <Acilir id="tanim-birimler" ad="Destek birimleri ve kurum adı" ozet={state.units.length + " birim"}>
          <section className="panel def-panel">
        <div className="section-heading">
          <div>
            <h2>
              <Settings2 size={18} /> Destek birimleri ve kurum adı
            </h2>
            <p>
              Bekleme işaretlerinde kullanılan birimler. Kurum adı menüde ve
              sayfa yolunda görünür: {orgName}
            </p>
          </div>
          <div className="buttons">
            <button
              className="secondary"
              onClick={() => openModal("unit", { unit: "" })}
            >
              <Plus size={17} /> Birim ekle
            </button>
            <button
              className="secondary"
              onClick={() => openModal("org", { orgName })}
            >
              Kurum adını değiştir
            </button>
          </div>
        </div>
        <div className="unit-tags">
          {state.units.map((x) => (
            <span key={x}>
              <Building2 size={16} />
              {x}
              <button
                type="button"
                className="icon-button"
                aria-label={x + " birimini sil"}
                disabled={busy}
                onClick={() => command({ action: "removeUnit", unit: x }, false, "Destek birimi silindi.")}
              >
                <Trash2 size={14} />
              </button>
            </span>
          ))}
        </div>
      </section>
        </Acilir>
        <Acilir id="tanim-qr" ad="QR kodları">
          <QrSheet operations={state.operations} locations={state.settings?.locations || []} orgName={orgName} />
        </Acilir>
      </Acilir>
      <Acilir id="g-org" grup ad="Organizasyon" ozet="Departman, müdürlük, direktörlük">
        <Acilir id="tanim-org" ad="Organizasyon yapısı" ozet={org.departments.length + " departman"}>
          <section className="panel def-panel">
        <div className="section-heading">
          <div>
            <h2>
              <Network size={18} /> Organizasyon yapısı
            </h2>
            <p>
              Departman → Müdürlük
              {org.levels.division ? " → Direktörlük" : ""}
              {org.levels.group ? " → Genel Müdürlük" : ""}. Kullanıcı formunda
              departman bu listeden seçilir; müdürlük otomatik gelir.
            </p>
          </div>
        </div>
        <div className="level-toggles">
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={org.levels.division}
              onChange={(e) =>
                edit({
                  ...org,
                  levels: {
                    division: e.target.checked,
                    group: e.target.checked && org.levels.group,
                  },
                })
              }
            />
            <span>
              <b>Direktörlük seviyesi</b>
              <small>
                Müdürlükler direktörlüklere bağlanır; "Direktör" rolü kendi
                direktörlüğünü görür.
              </small>
            </span>
            <em className={org.levels.division ? "on" : "off"}>
              {org.levels.division ? "Açık" : "Kapalı"}
            </em>
          </label>
          <label
            className={"toggle-row " + (!org.levels.division ? "disabled" : "")}
          >
            <input
              type="checkbox"
              disabled={!org.levels.division}
              checked={org.levels.group}
              onChange={(e) =>
                edit({
                  ...org,
                  levels: { ...org.levels, group: e.target.checked },
                })
              }
            />
            <span>
              <b>Genel müdürlük seviyesi</b>
              <small>
                Direktörlükler genel müdürlüklere bağlanır; "Genel müdür" rolü
                tümünü görür.
              </small>
            </span>
            <em className={org.levels.group ? "on" : "off"}>
              {org.levels.group ? "Açık" : "Kapalı"}
            </em>
          </label>
        </div>
        <div className="level-grid">
          <LevelTable
            title="Departman"
            rows={org.departments}
            parentKey="directorate"
            parentLabel="Müdürlük"
            parents={org.directorates
              .map((d) => d.name)
              .filter(Boolean)
              .sort(sortTr)}
            note={(r) => usersIn(r.name) + " aktif kullanıcı"}
            lockRow={(r) =>
              usersIn(r.name) ? "Kullanıcısı olan departman silinemez" : null
            }
            onChange={(rows) => edit({ ...org, departments: rows })}
          />
          <LevelTable
            title="Müdürlük"
            rows={org.directorates}
            parentKey={org.levels.division ? "division" : undefined}
            parentLabel="Direktörlük"
            parents={org.divisions
              .map((d) => d.name)
              .filter(Boolean)
              .sort(sortTr)}
            lockRow={(r) =>
              org.departments.some((d) => d.directorate === r.name)
                ? "Bağlı departmanı var"
                : null
            }
            onChange={(rows) => edit({ ...org, directorates: rows })}
          />
          {org.levels.division && (
            <LevelTable
              title="Direktörlük"
              rows={org.divisions}
              parentKey={org.levels.group ? "group" : undefined}
              parentLabel="Genel müdürlük"
              parents={org.groups.filter(Boolean).sort(sortTr)}
              lockRow={(r) =>
                org.directorates.some((d) => d.division === r.name)
                  ? "Bağlı müdürlüğü var"
                  : null
              }
              onChange={(rows) => edit({ ...org, divisions: rows })}
            />
          )}
          {org.levels.group && (
            <LevelTable
              title="Genel müdürlük"
              rows={org.groups.map((name) => ({ name }))}
              lockRow={(r) =>
                org.divisions.some((d) => d.group === r.name)
                  ? "Bağlı direktörlüğü var"
                  : null
              }
              onChange={(rows) =>
                edit({ ...org, groups: rows.map((r) => r.name) })
              }
            />
          )}
        </div>
        <UygulaCubugu t={orgT} farklar={orgFarki} />
      </section>
        </Acilir>
      </Acilir>
      <Acilir id="g-oneri" grup ad="Öneri ve değerlendirme" ozet="Sınıf, tip, ret nedeni, kampanya, benzer öneri">
        <Acilir id="tanim-siniflar" ad="Öneri sınıfları">
          <ListSettings k="categories" state={state} busy={busy} command={command} />
        </Acilir>
        <Acilir id="tanim-tipler" ad="Öneri tipleri">
          <ListSettings k="proposalTypes" state={state} busy={busy} command={command} />
        </Acilir>
        <Acilir id="tanim-ret" ad="Ret nedenleri">
          <ListSettings k="rejectReasons" state={state} busy={busy} command={command} />
        </Acilir>
        <Acilir id="tanim-uygulanamama" ad="Uygulanamama nedenleri">
          <ListSettings k="notImplementedReasons" state={state} busy={busy} command={command} />
        </Acilir>
        <Acilir id="tanim-kampanya" ad="Öneri kampanyaları">
          <CampaignSettings state={state} busy={busy} command={command} />
        </Acilir>
        <Acilir id="tanim-esanlam" ad="Eş anlamlılar">
          <section className="panel def-panel" ref={esKap}>
        <div className="section-heading">
          <div>
            <h2>
              <Layers size={18} /> Eş anlamlılar (benzer öneri araması)
            </h2>
            <p>
              Her satır bir grup; kelimeleri virgülle ayır. Aynı gruptaki
              kelimeler benzer öneri aramasında aynı sayılır. Örn. “palet, yük,
              istif”.
            </p>
          </div>
          {esCubuk}
        </div>
        <textarea
          className="synonym-box"
          aria-label="Eş anlamlı grupları"
          rows={5}
          value={esanlam.join("\n")}
          placeholder={
            "palet, yük\nforklift, istif makinesi, transpalet\nhata, kusur, uygunsuzluk"
          }
          onChange={(e) => {
            setEsanlam(e.target.value ? e.target.value.split("\n") : []);
          }}
        />
      </section>
        </Acilir>
      </Acilir>
      <Acilir id="g-kazanc" grup ad="Kazanç, puan ve ödül" ozet="Kazanç türü, para birimi, puan tablosu, ödül kuralı">
        <Acilir id="tanim-kazanc-turu" ad="Kazanç türleri">
          <ListSettings k="gainTypes" state={state} busy={busy} command={command} />
        </Acilir>
        <Acilir id="tanim-para" ad="Para birimi" ozet={state.settings?.currency || "₺"}>
          <section className="panel def-panel" aria-labelledby="currency-setting">
        <div className="section-heading">
          <h2 id="currency-setting">Para birimi</h2>
        </div>
        <label className="toggle-row">
          <select
            value={state.settings?.currency || "₺"}
            disabled={busy}
            onChange={(e) =>
              command(
                { action: "currencySettings", currency: e.target.value },
                false,
                "Para birimi güncellendi.",
              )
            }
          >
            {CURRENCIES.map(([c, label]) => (
              <option key={c} value={c}>
                {label}
              </option>
            ))}
          </select>
          <span>
            Kazanç, maliyet ve ödül tutarları bu simgeyle gösterilir; ekranlar,
            raporlar, e-postalar ve dışa aktarımlar dahil. Tutarlar çevrilmez,
            yalnız simge değişir.
          </span>
        </label>
      </section>
        </Acilir>
        <Acilir id="tanim-kontrol" ad="Kazanç kontrolü">
          <GainCheckPanel state={state} busy={busy} command={command} />
        </Acilir>
        <Acilir id="tanim-puan" ad="Puan tablosu">
          <ScoringSettings state={state} command={command} />
        </Acilir>
        <Acilir id="tanim-odul" ad="Ödül kuralları">
          <RewardSettings state={state} users={users} command={command} />
        </Acilir>
      </Acilir>
      <Acilir id="g-sure" grup ad="Süreler ve bildirimler" ozet="Hedef süre, tatil, e-posta, acil risk, izin">
        <Acilir id="tanim-sure" ad="Aşama hedef süreleri">
          <TargetDaysSettings state={state} command={command} />
        </Acilir>
        <Acilir id="tanim-eposta" ad="E-posta bildirimleri">
          <NotifySettings state={state} busy={busy} who={who} command={command} alert={alert} />
        </Acilir>
        <Acilir id="tanim-isg" ad="Acil risk ve izin">
          <section className="panel def-panel" aria-labelledby="safety-setting">
        <div className="section-heading">
          <h2 id="safety-setting">Acil risk ve izin</h2>
        </div>
        <label className="toggle-row">
          <select
            aria-label="İSG sorumlusu"
            value={state.settings?.safetyOfficer || ""}
            disabled={busy}
            onChange={(e) =>
              command(
                { action: "safetySettings", userId: e.target.value },
                false,
                "İSG sorumlusu güncellendi.",
              )
            }
          >
            <option value="">Sistem yöneticileri</option>
            {users
              .filter((x) => x.active !== 0)
              .sort((a, b) => a.name.localeCompare(b.name, "tr"))
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
          </select>
          <span>
            <b>İSG sorumlusu.</b> Acil güvenlik riski bu kişiye hemen e-postayla
            gider; kapatılana kadar her gün hatırlatılır. Bu bildirim kapatılamaz.
          </span>
        </label>
        <label className="toggle-row">
          <select
            aria-label="İzindeki sorumlunun önerileri"
            value={state.settings?.leaveMode || "wait"}
            disabled={busy}
            onChange={(e) =>
              command(
                { action: "leaveSettings", mode: e.target.value },
                false,
                "İzin kuralı güncellendi.",
              )
            }
          >
            <option value="wait">Beklesin</option>
            <option value="manager">Müdürüne geçsin</option>
          </select>
          <span>
            <b>İzindeki sorumlunun önerileri.</b> İzin tarihleri Kullanıcılar
            sayfasından ya da kişinin kendi bildirim menüsünden girilir.
          </span>
        </label>
      </section>
        </Acilir>
      </Acilir>
      <Acilir id="g-erisim" grup ad="Ekran ve erişim" ozet="Tanınma ekranı, yapay zekâ erişimi, sürüm">
        <Acilir id="tanim-taninma" ad="Tanınma ekranı">
          <section className="panel def-panel" aria-labelledby="rec-setting">
        <div className="section-heading">
          <h2 id="rec-setting">Tanınma ekranı</h2>
        </div>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={state.settings?.recognition !== false}
            disabled={busy}
            onChange={(e) =>
              command(
                { action: "recognitionSettings", enabled: e.target.checked },
                false,
                e.target.checked
                  ? "Tanınma ekranı açıldı."
                  : "Tanınma ekranı kapatıldı.",
              )
            }
          />
          <span>
            Herkes tamamlanan iyileştirmeleri (başlık, bölüm, öneren adları) ve
            departman katılım oranlarını görür; kişi kendi rozetlerini görür.
            Kişiler arası sıralama yoktur.
          </span>
        </label>
      </section>
        </Acilir>
        {edition === "ai" && (
        <Acilir id="tanim-mcp" ad="Yapay zekâ erişimi (MCP)">
          <section className="panel def-panel" aria-labelledby="ai-setting">
          <div className="section-heading">
            <h2 id="ai-setting">Yapay zekâ erişimi (MCP)</h2>
          </div>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={!!state.settings?.ai?.mcp}
              disabled={busy}
              onChange={(e) =>
                command(
                  { action: "aiSettings", mcp: e.target.checked },
                  false,
                  e.target.checked
                    ? "MCP erişimi açıldı."
                    : "MCP erişimi kapatıldı; anahtarlar çalışmaz.",
                )
              }
            />
            <span>
              Açıkken kullanıcılar kendi erişim anahtarını oluşturup kurumun{" "}
              <b>kendi sunucusundaki</b> yapay zekâyı bağlayabilir. Model
              yalnızca kişinin web'de görebildiği kayıtları okur; karar veremez,
              kayıt değiştiremez, ekleri görmez. Dış bir yapay zekâ hizmetine
              bağlamayın.
            </span>
          </label>
        </section>
        </Acilir>
        )}
        <Acilir id="tanim-kurulum" ad="Kurulum ve sürüm">
          <KurulumAyar orgName={orgName} />
        </Acilir>
      </Acilir>
      <Acilir id="g-aktarim" grup ad="Eski sistemden aktarım" ozet="Excel ile toplu öneri yükleme">
        <Acilir id="tanim-aktarim" ad="Eski önerileri yükle">
          <ProposalImport refresh={refresh || (() => {})} alert={alert} state={state} who={who} openModal={openModal} />
        </Acilir>
      </Acilir>
    </>
  );
}
