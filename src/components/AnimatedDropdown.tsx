import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface DropdownItem {
  value: string;
  label: string;
  sub?: string;
  swatch?: string;
}

export function AnimatedDropdown({
  items,
  value,
  placeholder = 'Select...',
  onSelect,
  id,
  resetOnSelect = false,
}: {
  items: DropdownItem[];
  value: string;
  placeholder?: string;
  onSelect: (val: string) => void;
  id?: string;
  resetOnSelect?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [flipUp, setFlipUp] = useState(false);
  const [popPos, setPopPos] = useState<React.CSSProperties>({});
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || popRef.current?.contains(t)) return;
      setOpen(false);
      setQuery('');
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    };
    const onScrollOrResize = (e: Event) => {
      if (e.type === 'scroll' && popRef.current && e.target instanceof Node && popRef.current.contains(e.target)) {
        return;
      }
      setOpen(false);
      setQuery('');
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onEsc);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onEsc);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open]);

  const toggle = () => {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const below = window.innerHeight - r.bottom;
      const above = r.top;
      const up = below < 230 && above > below;
      const avail = Math.max(110, (up ? above : below) - 12);
      const maxH = Math.min(240, avail);
      const w = Math.min(window.innerWidth - 16, Math.max(r.width, 210));
      const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left));
      setFlipUp(up);
      setPopPos({
        position: 'fixed',
        left: `${left}px`,
        width: `${w}px`,
        maxHeight: `${maxH}px`,
        right: 'auto',
        zIndex: 260,
        ...(up ? { bottom: `${window.innerHeight - r.top + 5}px`, top: 'auto' } : { top: `${r.bottom + 5}px`, bottom: 'auto' }),
      });
    }
    setOpen((v) => !v);
    if (open) setQuery('');
  };

  const selected = resetOnSelect ? undefined : items.find((i) => i.value === value);
  const ql = query.trim().toLowerCase();
  const filtered = ql
    ? items.filter((i) => i.label.toLowerCase().includes(ql) || (i.sub || '').toLowerCase().includes(ql))
    : items;

  const menu = open && typeof document !== 'undefined'
    ? createPortal(
      <div ref={popRef} className={`eddp portal ${flipUp ? 'up' : ''} show`} style={popPos} role="listbox">
        {items.length > 7 && (
          <input
            type="search"
            className="edd-search"
            placeholder="Search..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClick={(e) => e.stopPropagation()}
          />
        )}
        {filtered.length === 0 ? (
          <div className="edd-empty">No matches</div>
        ) : (
          filtered.map((it) => {
            const isSel = !resetOnSelect && it.value === value;
            return (
              <button
                key={it.value}
                type="button"
                className={`edd-opt ${isSel ? 'sel' : ''}`}
                role="option"
                aria-selected={isSel}
                onClick={() => {
                  onSelect(it.value);
                  setOpen(false);
                  setQuery('');
                }}
              >
                <span className="eddb-left">
                  {it.swatch && <span className="edd-thumb" style={{ background: it.swatch }} />}
                  <span className="eddb-lbl">
                    {it.label}
                    {it.sub && <span className="edd-sub"> · {it.sub}</span>}
                  </span>
                </span>
                <span className="edd-chk">{isSel ? '✓' : ''}</span>
              </button>
            );
          })
        )}
      </div>,
      document.body
    )
    : null;

  return (
    <div className={`edd ${open ? 'open' : ''}`} ref={rootRef}>
      <button id={id} type="button" ref={btnRef} className="eddb" onClick={toggle} aria-expanded={open}>
        <span className="eddb-left">
          {selected?.swatch && <span className="edd-thumb" style={{ background: selected.swatch }} />}
          <span className="eddb-lbl">{selected ? selected.label : placeholder}</span>
        </span>
        <span className="chev" aria-hidden="true" />
      </button>
      {menu}
    </div>
  );
}

/** Sliding pill segmented control (.tabs) with smooth gliding indicator */
export function SlidingTabs<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
}) {
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const count = Math.max(1, options.length);
  return (
    <div
      className="sliding-tabs"
      style={{
        ['--tab-count' as string]: count,
        ['--tab-idx' as string]: idx,
      }}
    >
      <span className="sliding-pill" aria-hidden="true" />
      {options.map((opt) => (
        <button
          key={String(opt.value)}
          type="button"
          className={opt.value === value ? 'active' : ''}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
