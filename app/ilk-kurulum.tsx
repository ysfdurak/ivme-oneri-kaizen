"use client";
// İlk kurulum kontrol listesi (yalnız sistem yöneticisi, yalnız kurum kurulumunda; vitrinde görünmez).
// Adımların çoğu veriden kendiliğinden anlaşılır; anlaşılamayanlar (liste düzenleme, e-postasız devam, duyuru)
// yöneticinin işaretiyle kaydedilir (lib/kurulum.ts → adimAyarla). Ayrıntılı rehber: docs/ILK_KURULUM.md.
import { apiIstek } from "../lib/istek";
import { tanimaGit } from "./definitions-page";
import React, { useEffect, useState } from "react";
import { CheckCircle2, Circle, Rocket } from "lucide-react";
import type { State, User } from "../lib/model";
import { translate } from "../lib/i18n";

type Durum = { adimlar: Record<string, boolean>; eposta: boolean };
type Adim = {
  id: string;
  baslik: string;
  aciklama: string;
  tamam: boolean;
  git?: string;
  /** Aynı sayfada kaydırılacak bölümün kimliği (Tanımlar'daki bölümler). */
  kaydir?: string;
  kaydirMetin?: string;
  elle?: string;
  elleMetin?: string;
  baglanti?: string;
};

const REHBER = "https://github.com/ysfdurak/ivme-oneri-kaizen/blob/main/docs/ILK_KURULUM.md";
const KVKK = "https://github.com/ysfdurak/ivme-oneri-kaizen/blob/main/docs/KVKK_VE_CALISAN_BILGILENDIRME.md";
const NOTR_AD = ["Sistem Yöneticisi", "System administrator"];

/** Kurulum durumu: vitrinde ya da yönetici değilse null. */
function useKurulumDurumu() {
  const [d, setD] = useState<Durum | null>(null);
  const yukle = () =>
    apiIstek("/api/kurulum", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: any) => setD(b && !b.vitrin && b.adimlar ? b : null))
      .catch(() => setD(null));
  useEffect(() => {
    yukle();
  }, []);
  return [d, setD] as const;
}

export function adimlar(state: State, users: User[], d: Durum): Adim[] {
  const aktif = users.filter((u) => u.active !== 0);
  const yonetici = users.find((u) => u.role === "admin" && u.active !== 0);
  const gecerli = (id?: string | null) => !!id && aktif.some((u) => u.id === id);
  const matris = state.matrix || [];
  const sorumlular = [...new Set(matris.map((r) => r.operationOwner))];
  return [
    {
      id: "kurum",
      baslik: "Kurum adını girin",
      aciklama: "Sayfa başlığında ve e-postalarda görünür. Tanımlar → Organizasyon → Kurum adı.",
      tamam: !!state.settings?.orgName?.trim(),
    },
    {
      id: "kendin",
      baslik: "Kendi adınızı ve bölümünüzü yazın",
      aciklama: "Yönetici hesabı \"Sistem Yöneticisi\" adıyla gelir. Kullanıcılar ekranında kendi kaydınızı düzenleyin.",
      tamam: !!yonetici && !NOTR_AD.includes(yonetici.name),
      git: "users",
    },
    {
      id: "bolumler",
      baslik: "Bölümleri ve destek birimlerini tanımlayın",
      aciklama:
        "Bölüm: önerinin yönlendirildiği iş alanı (ör. Mal Kabul, Üretim Hattı 1). Destek birimi: aksiyonda iş beklenen birim (ör. IT, Bakım). Kurulum boş gelir; bu sayfada ekleyin.",
      tamam: (state.operations || []).length > 0 && (state.units || []).length > 0,
      kaydir: (state.operations || []).length > 0 ? "tanim-birimler" : "tanim-bolumler",
      kaydirMetin: (state.operations || []).length > 0 ? "Destek birimleri" : "Bölümler",
    },
    {
      id: "kisiler",
      baslik: "Kişileri aktarın",
      aciklama: "Kullanıcılar → Excel'den yükle. Şablonu indirip doldurun; önce önizlemede hataları görün.",
      tamam: aktif.length > 1,
      git: "users",
    },
    {
      id: "matris",
      baslik: "Bölüm sorumlularını atayın",
      aciklama: "Eklediğiniz bölüm sorumlusuz gelir; o bölüme gelen öneriler sorumlu girilene kadar bekler. Atama matrisi'nde her bölüm için ön değerlendirici ve bölüm sorumlusu seçin.",
      tamam: matris.length > 0 && matris.every((r) => r.pre && r.operationOwner && r.pre !== "admin" && r.operationOwner !== "admin"),
      git: "matrix",
    },
    {
      id: "mudur",
      baslik: "Bölüm sorumlularının müdürünü tanımlayın",
      aciklama: "Sorumlu bir öneriyi kabul edince onay için kendi müdürüne gider; müdürü tanımlı olmayan sorumlu kabul veremez.",
      tamam: sorumlular.length > 0 && sorumlular.every((id) => gecerli(users.find((u) => u.id === id)?.manager)),
      git: "users",
    },
    {
      id: "liste",
      baslik: "Lokasyonları ve listeleri gözden geçirin",
      aciklama: "Lokasyonlar (tesis, depo, hat) boş gelir. Öneri sınıfları, ret nedenleri, kazanç türleri ve puan kriterleri yaygın kullanılan başlangıç listeleridir; kurumunuza göre değiştirin.",
      tamam: !!d.adimlar.liste,
      elle: "liste",
      elleMetin: "Düzenledim",
    },
    {
      id: "eposta",
      baslik: "E-postayı bağlayın",
      aciklama: d.eposta
        ? "E-posta gönderimi açık."
        : "Şu an e-postalar gönderilmiyor, yalnız giden kutusunda görünüyor. Bu sayfadaki E-posta bildirimleri → E-posta ayarları'ndan Microsoft 365 ya da web kancası bilgilerini girin, sonra kendinize test e-postası gönderin.",
      tamam: d.eposta || !!d.adimlar.eposta,
      kaydir: "notify-title",
      kaydirMetin: "E-posta ayarları",
      elle: d.eposta ? undefined : "eposta",
      elleMetin: "Şimdilik e-postasız devam",
    },
    {
      id: "duyuru",
      baslik: "Çalışanlara duyurun",
      aciklama: "Kişisel veriler için aydınlatma metni ve duyuru taslağı hazır; kurumunuzun KVKK sorumlusuna onaylatın.",
      tamam: !!d.adimlar.duyuru,
      elle: "duyuru",
      elleMetin: "Duyurdum",
      baglanti: KVKK,
    },
    {
      id: "deneme",
      baslik: "Bir deneme önerisiyle akışı deneyin",
      aciklama: "Bir öneri verin; ön değerlendirme, kabul ve müdür onayının doğru kişilere gittiğini görün.",
      tamam: (state.proposals || []).length > 0,
      git: "new",
    },
  ];
}

/** Tanımlar'ın başındaki kontrol listesi. */
export default function IlkKurulum({
  state,
  users,
  go,
  kurumAc,
}: {
  state: State;
  users: User[];
  go: (page: string) => void;
  kurumAc?: () => void;
}) {
  const [d, setD] = useKurulumDurumu();
  const [busy, setBusy] = useState(false);
  if (!d || d.adimlar.gizle) return null;
  const liste = adimlar(state, users, d);
  const biten = liste.filter((a) => a.tamam).length;

  async function isaretle(anahtar: string, tamam: boolean) {
    setBusy(true);
    try {
      const r = await apiIstek("/api/kurulum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "adim", anahtar, tamam }),
      });
      if (r.ok) setD(await r.json());
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel def-panel ilk-kurulum" aria-labelledby="ilk-kurulum-baslik">
      <div className="section-heading">
        <div>
          <h2 id="ilk-kurulum-baslik">
            <Rocket size={18} aria-hidden /> İlk kurulum
          </h2>
          <p>
            {`${liste.length} adımdan ${biten} tanesi tamam.`}{" "}
            <a href={REHBER} target="_blank" rel="noreferrer">Ayrıntılı rehber</a>
          </p>
        </div>
        <button className="text-button" disabled={busy} onClick={() => isaretle("gizle", true)}>
          Listeyi gizle
        </button>
      </div>
      <div
        className="ilk-kurulum-ilerleme"
        role="progressbar"
        aria-label="İlk kurulum ilerlemesi"
        aria-valuemin={0}
        aria-valuemax={liste.length}
        aria-valuenow={biten}
      >
        <span style={{ width: `${Math.round((biten / liste.length) * 100)}%` }} />
      </div>
      <ol className="ilk-kurulum-liste">
        {liste.map((a) => (
          <li key={a.id} className={a.tamam ? "tamam" : ""}>
            {a.tamam ? <CheckCircle2 size={18} aria-label={translate("Tamam")} /> : <Circle size={18} aria-label={translate("Bekliyor")} />}
            <div>
              <b>{a.baslik}</b>
              <p className="muted">{a.aciklama}</p>
              {!a.tamam && (
                <div className="buttons">
                  {a.id === "kurum" && kurumAc && (
                    <button className="secondary" onClick={kurumAc}>
                      Kurum adı
                    </button>
                  )}
                  {a.kaydir && (
                    <button
                      className="secondary"
                      onClick={() => tanimaGit(a.kaydir!)}
                    >
                      {a.kaydirMetin}
                    </button>
                  )}
                  {a.git && (
                    <button className="secondary" onClick={() => go(a.git!)}>
                      {a.git === "users" ? "Kullanıcılar" : a.git === "matrix" ? "Atama matrisi" : "Öneri ver"}
                    </button>
                  )}
                  {a.baglanti && (
                    <a className="text-button" href={a.baglanti} target="_blank" rel="noreferrer">Metni aç</a>
                  )}
                  {a.elle && (
                    <button className="text-button" disabled={busy} onClick={() => isaretle(a.elle!, true)}>
                      {a.elleMetin}
                    </button>
                  )}
                </div>
              )}
              {a.tamam && a.elle && d.adimlar[a.elle] && (
                <button className="text-button" disabled={busy} onClick={() => isaretle(a.elle!, false)}>
                  Geri al
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Çalışma merkezindeki kısa hatırlatma: liste bitmediyse ve gizlenmediyse görünür. */
export function IlkKurulumHatirlatma({ state, users, go }: { state: State; users: User[]; go: (page: string) => void }) {
  const [d] = useKurulumDurumu();
  if (!d || d.adimlar.gizle) return null;
  const liste = adimlar(state, users, d);
  const biten = liste.filter((a) => a.tamam).length;
  if (biten === liste.length) return null;
  return (
    <div className="panel ilk-kurulum-hatirlatma" role="status">
      <Rocket size={18} aria-hidden />
      <span>{`İlk kurulum: ${liste.length} adımdan ${biten} tanesi tamam.`}</span>
      <button className="secondary" onClick={() => go("definitions")}>
        Listeyi aç
      </button>
    </div>
  );
}
