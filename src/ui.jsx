import { useEffect, useRef, useState } from 'preact/hooks';
import { COLORS } from './lib.js';

const P = { plus: 'M5 12h14M12 5v14', left: 'm15 18-6-6 6-6', right: 'm9 18 6-6-6-6', up: 'm18 15-6-6-6 6', down: 'm6 9 6 6 6-6', x: 'M18 6 6 18M6 6l12 12', more: 'M5 12h.01M12 12h.01M19 12h.01', table: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14', board: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', go: 'M7 17 17 7M8 7h9v9', trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', chat: 'M4 5h16v11H10l-5 4v-4H4z' };
export const Ic = ({ n }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;
export const Btn = ({ icon, go, bare, bad, label, children, class: k = '', ...p }) => (
  <button type="button" class={`btn ${go ? 'go' : ''} ${bare ? 'bare' : ''} ${bad ? 'bad' : ''} ${!children ? 'icon' : ''} ${k}`} aria-label={label} title={!children ? label : undefined} {...p}>{icon && <Ic n={icon} />}{children}</button>);
export const Field = ({ label, wide, hint, children }) => <label class={`field ${wide ? 'wide' : ''}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
export const Chip = ({ c = '', children }) => <span class="chip" data-c={c}>{children}</span>;
export const Seg = ({ value, options, onPick, label }) => <span class="seg" role="group" aria-label={label}>{options.map(([v, t, icon]) => <button type="button" aria-pressed={v === value} onClick={() => onPick(v)}>{icon && <Ic n={icon} />}{t}</button>)}</span>;
export const Swatches = ({ value, onPick }) => <div class="sws">{COLORS.map(c => <button type="button" class="sw" data-c={c} aria-label={c} title={c} aria-pressed={c === value} onClick={() => onPick(c)} />)}</div>;
export const Check = ({ checked, onChange, children, ...p }) => <label class="chk"><input type="checkbox" checked={checked} onChange={e => onChange(e.currentTarget.checked)} {...p} /><span>{children}</span></label>;
export const Empty = ({ title, children, action }) => <div class="empty"><h2>{title}</h2>{children && <p class="muted">{children}</p>}{action}</div>;
export const Loading = ({ rows = 4 }) => <div class="skel" role="status" aria-label="Loading">{Array.from({ length: rows }, () => <i />)}</div>;

export function Dialog({ title, onClose, wide, children }) {
  const ref = useRef();
  useEffect(() => { ref.current.showModal(); }, []);
  return <dialog ref={ref} class={wide ? 'wide-d' : ''} aria-label={title} onClose={e => e.target === ref.current && onClose()} onMouseDown={e => e.target === ref.current && ref.current.close()}>
    <div class="dh"><h2>{title}</h2><Btn bare icon="x" label="Close" onClick={() => ref.current.close()} /></div><div class="db">{children}</div></dialog>;
}
/* items: [text, fn, bad?] ; opens below its button */
export function Menu({ icon = 'more', label, text, items, cls = '', children }) {
  const btn = useRef(), pop = useRef(), [open, set] = useState(false);
  const show = () => {
    const m = pop.current; if (m.matches(':popover-open')) return m.hidePopover();
    m.showPopover(); const r = btn.current.getBoundingClientRect(), b = m.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(r.left, innerWidth - b.width - 8)) + 'px';
    m.style.top = (r.bottom + 4 + b.height > innerHeight ? Math.max(8, r.top - b.height - 4) : r.bottom + 4) + 'px';
    m.querySelector('button')?.focus();
  };
  return <><button type="button" ref={btn} class={cls || `btn ${text ? '' : 'icon bare'}`} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={show}>{children || <>{icon && <Ic n={icon} />}{text}</>}</button>
    <div ref={pop} popover="auto" class="menu" onToggle={e => set(e.newState === 'open')}>{items.filter(Boolean).map(([t, fn, bad]) => <button type="button" class={bad ? 'bad' : ''} onClick={() => { pop.current.hidePopover(); fn(); }}>{t}</button>)}</div></>;
}

/* one toast and one question at a time, callable from anywhere */
let setToast = () => {}, setAsk = () => {};
export const toast = (msg, undo) => setToast({ msg, undo });
export const ask = (title, text, yes = 'Delete') => new Promise(res => setAsk({ title, text, yes, res }));
export function Overlays() {
  const [t, st] = useState(null), [a, sa] = useState(null), box = useRef(); setToast = st; setAsk = sa;
  useEffect(() => { if (!t) return; const el = box.current; el.hidePopover?.(); el.showPopover?.(); const k = setTimeout(() => st(null), 8000); return () => clearTimeout(k); }, [t]);
  const done = v => { a.res(v); sa(null); };
  return <>{a && <Dialog title={a.title} onClose={() => done(false)}><p>{a.text}</p><div class="row end"><Btn onClick={() => done(false)}>Cancel</Btn><Btn bad onClick={() => done(true)}>{a.yes}</Btn></div></Dialog>}
    {t && <div ref={box} class="toast" role="status" popover="manual"><span>{t.msg}</span><button type="button" onClick={() => { t.undo?.(); st(null); }}>{t.undo ? 'Undo' : 'OK'}</button></div>}</>;
}
export async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); } catch { toast('Your browser blocked copying. Select the text and press Ctrl+C.'); }
}
export function People({ people, value, onChange, legend = 'For' }) {
  const all = value.includes('*');
  return <fieldset class="who"><legend>{legend}</legend><Check checked={all} onChange={v => onChange(v ? ['*'] : [])}>Everyone</Check>
    {!all && people.map(p => <Check key={p.email} checked={value.includes(p.email)} onChange={v => onChange(v ? [...value, p.email] : value.filter(x => x !== p.email))}>{p.name}</Check>)}</fieldset>;
}
