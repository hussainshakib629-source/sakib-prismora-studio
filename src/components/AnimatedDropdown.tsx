import { useEffect, useRef, useState } from 'react';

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

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    };
    const onScrollOrResize = () => {
      setOpen(false);
      setQuery('');
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onEsc);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onEsc);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open]);

  const toggle = () => {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const below = window.innerHeight - r.bottom;
      const up = below < 240 && r.top > below;
      setFlipUp(up);
      setPopPos({
        position: 'fixed',
        left: `${Math.max(8, Math.min(window.innerWidth - Math.max(160, r.width) - 8, r.left))}px`,
        width: `${Math.max(160, r.width)}px`,
        right: 'auto',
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

  return (
    <div className={`edd ${open ? 'open' : ''}`} ref={rootRef}>
      <button id={id} type="button" ref={btnRef} className="eddb" onClick={toggle} aria-expanded={open}>
        <span className="eddb-left">
          {selected?.swatch && <span className="edd-thumb" style={{ background: selected.swatch }} />}
          <span className="eddb-lbl">{selected ? selected.label : placeholder}</span>
        </span>
        <span className="chev" aria-hidden="true" />
      </button>

      <div className={`eddp ${flipUp ? 'up' : ''} ${open ? 'show' : ''}`} style={popPos} role="listbox">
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
      </div>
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
