"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// Covers the screen from the moment an internal link is followed until the
// new route has rendered, held a moment so the motion reads instead of
// flashing. Links in the same page (hash or query only) are left alone.
export function PageLoader({ label, children }: { label: string; children: React.ReactNode }) {
  const path = usePathname();
  const [on, setOn] = useState(false);
  const since = useRef(0);

  useEffect(() => {
    function follow(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.hasAttribute("data-no-loader")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.pathname === location.pathname) return;
      since.current = Date.now();
      setOn(true);
    }
    document.addEventListener("click", follow, true);
    return () => document.removeEventListener("click", follow, true);
  }, []);

  useEffect(() => {
    if (!since.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(() => {
      since.current = 0;
      setOn(false);
    }, reduce ? 0 : Math.max(0, 450 - (Date.now() - since.current)));
    return () => window.clearTimeout(t);
  }, [path]);

  // A navigation that never lands must not leave the page covered.
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(() => setOn(false), 9000);
    return () => window.clearTimeout(t);
  }, [on]);

  return (
    <div className={on ? "pl is-on" : "pl"} role="status" aria-live="polite" aria-hidden={!on}>
      {children}
      <span>{label}</span>
    </div>
  );
}
