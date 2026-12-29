import { useEffect, useState } from 'react';

interface TipState {
  text: string;
  x: number;
  y: number;
}

/**
 * Global floating tooltip shown on BOTH mouse hover AND touch/click
 * so every tool displays its exact name (and keyboard shortcut) cleanly.
 */
export function ToolTip() {
  const [tip, setTip] = useState<TipState | null>(null);

  useEffect(() => {
    let hideTimer = 0;

    const getLabel = (el: HTMLElement | null): { target: HTMLElement; text: string } | null => {
      if (!el) return null;
      const hit = el.closest('[data-tip], [title], button[aria-label], .thumb-card, .gal-card, .pt-handle') as HTMLElement | null;
      if (!hit) return null;
      const raw = hit.getAttribute('data-tip')
        || hit.getAttribute('title')
        || hit.getAttribute('aria-label')
        || hit.querySelector('.thumb-lbl, .gal-name, .rail-txt')?.textContent?.trim()
        || hit.textContent?.trim()
        || '';
      const text = raw.replace(/\s+/g, ' ').trim();
      if (!text || text.length > 72) return null;
      return { target: hit, text };
    };

    const showAt = (target: HTMLElement, text: string, autoHideMs = 0) => {
      window.clearTimeout(hideTimer);
      const r = target.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      const cx = Math.max(64, Math.min(window.innerWidth - 64, r.left + r.width / 2));
      const above = r.top > 42;
      const y = above ? r.top - 8 : r.bottom + 8;
      setTip({ text, x: cx, y });
      if (autoHideMs > 0) {
        hideTimer = window.setTimeout(() => setTip(null), autoHideMs);
      }
    };

    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const info = getLabel(e.target as HTMLElement | null);
      if (info) showAt(info.target, info.text);
      else setTip(null);
    };

    const onOut = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rel = e.relatedTarget as HTMLElement | null;
      if (!rel || !getLabel(rel)) setTip(null);
    };

    const onDown = (e: PointerEvent) => {
      const info = getLabel(e.target as HTMLElement | null);
      if (info) showAt(info.target, info.text, 1200);
    };

    const onScroll = () => setTip(null);

    document.addEventListener('pointerover', onOver, true);
    document.addEventListener('pointerout', onOut, true);
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.clearTimeout(hideTimer);
      document.removeEventListener('pointerover', onOver, true);
      document.removeEventListener('pointerout', onOut, true);
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, []);

  if (!tip) return null;
  return (
    <div
      className="global-tooltip"
      style={{ left: tip.x, top: tip.y }}
      role="tooltip"
    >
      {tip.text}
    </div>
  );
}
