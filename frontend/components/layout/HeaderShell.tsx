"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Sticky header wrapper.
 * - data-scrolled once the page has scrolled (Figma Global/Header "Scrolled", 54:14723: the top bar
 *   collapses, the bar shrinks to 64px and gains a shadow). Hysteresis avoids flicker when collapsing
 *   changes the page height.
 * - Below lg the bar hides on scroll down and comes back on scroll up (Figma Headers, 55:1147).
 * - Exposes the visible header height as --header-h for sticky sub-navigation and sidebars.
 */
export function HeaderShell({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    let last = window.scrollY;
    const mobile = window.matchMedia("(max-width: 1023.98px)");
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled((s) => (s ? y > 8 : y > 120));
      // Ignore tiny moves; never hide while a dialog (drawer, search) is open.
      if (Math.abs(y - last) > 6) {
        setHidden(mobile.matches && y > last && y > 120 && !document.querySelector("dialog[open]"));
        last = y;
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const update = () => root.style.setProperty("--header-h", hidden ? "0px" : `${el.offsetHeight}px`);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hidden]);

  return (
    <header
      ref={ref}
      data-scrolled={scrolled || undefined}
      data-hidden={hidden || undefined}
      className="group/header sticky top-0 z-40 bg-white transition-[translate,box-shadow] duration-200 data-[hidden]:-translate-y-full data-[scrolled]:shadow-card"
    >
      {children}
    </header>
  );
}
