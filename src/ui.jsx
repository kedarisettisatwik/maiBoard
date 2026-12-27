import { useEffect, useRef, useState } from 'preact/hooks';
import { COLORS } from './lib.js';

const P = { plus: 'M5 12h14M12 5v14', left: 'm15 18-6-6 6-6', right: 'm9 18 6-6-6-6', up: 'm18 15-6-6-6 6', down: 'm6 9 6 6 6-6', x: 'M18 6 6 18M6 6l12 12', more: 'M5 12h.01M12 12h.01M19 12h.01', table: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14', board: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', go: 'M7 17 17 7M8 7h9v9', trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', chat: 'M4 5h16v11H10l-5 4v-4H4z', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', targets: 'M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l8-8', tasks: 'M4 6l2 2 3-4M4 16l2 2 3-4M13 6h7M13 17h7', forms: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3', report: 'M4 20h16M7 20v-6M12 20V8M17 20V4', team: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6M18 14.500a6 6 0 0 1 3 5.500' };
export const Avatar = ({ name }) => <span class="av" aria-hidden="true">{name.split(/\s+/).slice(0, 2).map(w => [...w][0]).join('').toUpperCase()}</span>;
/* a handful of paper slips thrown from where something was finished */
export function cheer(e) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = e.currentTarget.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  for (let i = 0; i < 18; i++) { const s = document.createElement('i'), a = Math.random() * 6.28, d = 50 + Math.random() * 90; s.className = 'bit'; s.style.left = x + 'px'; s.style.top = y + 'px'; document.body.append(s);
    s.animate([{ transform: 'translate(-50%,-50%)' }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 40}px) rotate(${a * 90}deg)`, opacity: 1, offset: .5 }, { transform: `translate(${Math.cos(a) * d * 1.2}px,${Math.sin(a) * d + 90}px) rotate(${a * 200}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => s.remove(); }
}
export const Ic = ({ n }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;
export const Btn = ({ icon, go, bare, bad, label, children, class: k = '', ...p }) => (
  <button type="button" class={`btn ${go ? 'go' : ''} ${bare ? 'bare' : ''} ${bad ? 'bad' : ''} ${!children ? 'icon' : ''} ${k}`} aria-label={label} title={!children ? label : undefined} {...p}>{icon && <Ic n={icon} />}{children}</button>);
export const Field = ({ label, wide, hint, children }) => <label class={`field ${wide ? 'wide' : ''}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
export const Chip = ({ c = '', children }) => <span class="chip" data-c={c}>{children}</span>;
export const Seg = ({ value, options, onPick, label }) => <span class="seg" role="group" aria-label={label}>{options.map(([v, t, icon]) => <button type="button" aria-pressed={v === value} onClick={() => onPick(v)}>{icon && <Ic n={icon} />}{t}</button>)}</span>;
export const Hue = ({ c }) => <><span class="dot" data-c={c} />{c ? c[0].toUpperCase() + c.slice(1) : 'None'}</>;
export const Swatches = ({ value, onPick }) => <div class="sws">{COLORS.map(c => <button type="button" class="sw" data-c={c} aria-label={c} title={c} aria-pressed={c === value} onClick={() => onPick(c)} />)}</div>;
export const Check = ({ checked, onChange, children, ...p }) => <label class="chk"><input type="checkbox" checked={checked} onChange={e => onChange(e.currentTarget.checked)} {...p} /><span>{children}</span></label>;
export const Empty = ({ title, children, action }) => <div class="empty"><span class="pile" aria-hidden="true"><i /><i /><i /></span><h2>{title}</h2>{children && <p class="muted">{children}</p>}{action}</div>;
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
