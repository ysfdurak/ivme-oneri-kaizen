"use client";
import { useEffect, useRef } from "react";
import { nextMove, restorePlace, type Place } from "../lib/nav-history";

const KEY = "ivme";
const read = (): Place | undefined => (history.state || {})[KEY];
// Çatının kendi geçmiş alanları korunur.
const write = (how: "pushState" | "replaceState", place: Place) =>
  history[how]({ ...(history.state || {}), [KEY]: place }, "", location.href);

/** Ekran, açık öneri ve pencereyi geri tuşuna bağlar. Kaç öneri üst üste açık, onu döner. */
export function useBackButton(o: {
  user?: string;
  ready: boolean;
  /** Veri gelmeden menüye basıldıysa true: yenilemeden önceki ekran geri açılmaz, kişinin seçtiği kalır. */
  secildi: { readonly current: boolean };
  page: string;
  detail: string | null;
  /** Üstte pencere ya da menü açık mı; geri tuşu önce onu kapatır. */
  top: boolean;
  closeTop: () => void;
  go: (page: string, detail: string | null) => void;
}) {
  const now = useRef(o);
  const closing = useRef(false);
  useEffect(() => {
    now.current = o;
  });
  const sync = useRef(() => {
    const { user, page, detail, top } = now.current;
    if (!user || closing.current) return;
    for (let i = 0; i < 4; i++) {
      const m = nextMove(read(), { user, page, detail, top });
      if (m.type === "none") return;
      if (m.type === "back") {
        closing.current = true;
        history.go(-m.steps);
        return;
      }
      if (m.type === "replace") write("replaceState", m.place);
      else m.places.forEach((x) => write("pushState", x));
    }
  });
  // Yenilemeden sonra ilk hazır olunca: geçmiş kaydındaki ekran ve öneri geri açılır, sonra eşitleme sürer.
  const restored = useRef(false);
  useEffect(() => {
    if (!o.ready) return;
    if (!restored.current && o.user) {
      restored.current = true;
      const to = o.secildi.current ? null : restorePlace(read(), { user: o.user, page: o.page, detail: o.detail });
      if (to) {
        o.go(to.page, to.detail);
        return;
      }
    }
    sync.current();
  }, [o.ready, o.user, o.page, o.detail, o.top]);
  useEffect(() => {
    const onPop = () => {
      const to = read();
      const { user, page, detail, top, closeTop, go } = now.current;
      if (closing.current) {
        closing.current = false;
        sync.current();
        return;
      }
      if (!user || !to) return;
      // Pencere açıkken geri tuşu yalnız pencereyi kapatır; alttaki ekran yerinde kalır.
      if (to.user !== user) write("replaceState", { user, page, detail: null, depth: 0 });
      else if (top) closeTop();
      else if (to.page !== page || to.detail !== detail) go(to.page, to.detail);
      else sync.current();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
}
