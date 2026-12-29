import { Keyboard, X } from 'lucide-react';
import { SHORTCUT_GROUPS, SHORTCUTS } from '../data/shortcuts';
import { useStudioStore } from '../store/useStudioStore';

export function ShortcutsModal() {
  const { shortcutsOpen, setShortcutsOpen } = useStudioStore();
  if (!shortcutsOpen) return null;

  return (
    <div className="modal-bg" onClick={() => setShortcutsOpen(false)}>
      <div
        className="modal shortcuts-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard Shortcuts"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Keyboard size={15} /> Keyboard Shortcuts (Photoshop / Illustrator Style)
          </span>
          <button className="icon-btn ghost" onClick={() => setShortcutsOpen(false)} aria-label="Close">
            <X size={15} />
          </button>
        </div>
        <div className="modal-body sc-body">
          {SHORTCUT_GROUPS.map((grp) => (
            <section key={grp} className="sc-group">
              <div className="drawer-group-title"><span>{grp}</span></div>
              <div className="sc-list">
                {SHORTCUTS.filter((s) => s.group === grp).map((item) => (
                  <div className="sc-row" key={item.label}>
                    <div className="sc-label">
                      <span>{item.label}</span>
                      {item.psNote && <span className="sc-note">{item.psNote}</span>}
                    </div>
                    <div className="sc-keys">
                      {item.keys.map((k, idx) => (
                        <span key={k + idx} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          {idx > 0 && <span style={{ color: 'var(--ink-3)', fontSize: 10 }}>+</span>}
                          <kbd className="kbd kbd-lg">{k}</kbd>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
        <div className="modal-foot">
          <span style={{ marginRight: 'auto', fontSize: 11, color: 'var(--ink-3)' }}>
            Tip: On Mac, use ⌘ Cmd instead of Ctrl. Press <kbd className="kbd">?</kbd> anytime.
          </span>
          <button className="primary" onClick={() => setShortcutsOpen(false)}>Got it</button>
        </div>
      </div>
    </div>
  );
}
