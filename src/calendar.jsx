import { useState } from 'preact/hooks';
import { forMe, useRows, useS, useUnion, write } from './store.js';
import { add, day, diff, dues, eventsIn, falls, finished, fmt, isFor, monday, plural, span, titleOf, today, uid } from './lib.js';
import { Avatar, Btn, Check, Dialog, Field, Loading, People, Seg, Swatches, ask, toast } from './ui.jsx';

export const useEvents = () => { const S = useS(), p = `${S.path}/events`;
  return useUnion(S.mgr ? [[p]] : [...forMe(S, 'events'), [p, ['by', '==', S.me]], [p, ['kind', '==', 'leave']]]); };
export const WeekNav = ({ at, set, step = 7 }) => <div class="row"><Btn icon="left" label="Earlier" onClick={() => set(add(at, -step))} /><Btn icon="right" label="Later" onClick={() => set(add(at, step))} /><Btn disabled={at === monday(today())} onClick={() => set(monday(today()))}>This week</Btn></div>;
const SHOW = [['meeting', 'Meetings'], ['leave', 'Leave'], ['due', 'Due dates'], ['task', 'Tasks and forms']];

export function Calendar({ compact }) {
  const S = useS(), [at, setAt] = useState(monday(today())), [weeks, setWeeks] = useState(1), [off, setOff] = useState([]), [edit, setEdit] = useState(null);
  const events = useEvents(), tasks = useUnion(forMe(S, 'tasks')), forms = useUnion(forMe(S, 'forms')), tables = S.tables.filter(t => t.cols.some(c => c.due)), { rows, ready } = useRows(tables);
  const n = weeks * 7, to = add(at, n - 1), days = Array.from({ length: n }, (_, i) => add(at, i)), on = k => !off.includes(k), t0 = today();
  const evs = eventsIn(events || [], at, to);
  const items = p => [
    ...evs.filter(e => on(e.kind) && isFor(e, p.email)).map(e => ({ a: e.day, b: e.last, c: e.kind === 'leave' ? 'grey' : e.color, k: e.kind, text: e.kind === 'leave' ? e.title || 'Leave' : e.title, time: e.start, go: () => setEdit(events.find(x => x.id === e.id)) })),
    ...(on('due') ? tables.flatMap(t => (rows[t.id] || []).filter(r => r.by === p.email).flatMap(r => dues(t, r).filter(d => d >= at && d <= to).map(d => ({ a: d, b: d, k: finished(t, r) ? 'fin' : d < t0 ? 'due over' : 'due', text: titleOf(t, r), go: () => S.openRow(t.id, r.id) })))) : []),
    ...(on('task') ? [...(tasks || []).map(x => [x, '#/tasks']), ...(forms || []).filter(f => f.open).map(x => [x, `#/forms/${x.id}`])].filter(([x]) => isFor(x, p.email) && !(p.mgr && x.questions)).flatMap(([x, href]) => days.filter(d => falls(x, d)).map(d => ({ a: d, b: d, k: 'task', text: x.title, go: () => { location.hash = href; } }))) : []),
  ].sort((x, y) => x.a.localeCompare(y.a) || diff(y.a, y.b) - diff(x.a, x.b) || (x.time || '').localeCompare(y.time || ''));
  const row = p => { const ends = []; const laid = items(p).map(i => { const a = i.a < at ? at : i.a, b = i.b > to ? to : i.b; let l = ends.findIndex(e => e < a); if (l < 0) l = ends.length; ends[l] = b; return { ...i, l, s: diff(at, a) + 1, w: diff(a, b) + 1 }; });
    return <div class="cal-r" style={{ '--lanes': Math.max(1, ends.length) }}><div class="cal-p"><Avatar name={p.name} /><span>{p.name}</span></div><div class="cal-t">{days.map((d, i) => <button type="button" class={`cal-d ${[0, 6].includes(day(d).getDay()) ? 'off' : ''} ${d === t0 ? 'now' : ''}`} style={{ gridColumn: i + 1 }} aria-label={`Add for ${p.name} on ${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}`} onClick={() => (S.mgr || p.email === S.me ? setEdit(blank(d, [p.email])) : toast('You can add meetings and leave in your own row'))} />)}
      {laid.map(i => <button type="button" class={`ev ${i.k}`} data-c={i.c || ''} style={{ gridColumn: `${i.s} / span ${i.w}`, gridRow: i.l + 1 }} title={`${i.time ? i.time + ' ' : ''}${i.text}`} onClick={i.go}>{i.time && <span class="num">{i.time} </span>}{i.text}</button>)}</div></div>; };
  const blank = (d, who) => ({ kind: 'meeting', title: '', date: d, end: '', start: '10:00', endT: '10:30', who, color: 'grey', repeat: 'once', until: '', notes: '', by: S.me });
  return <section class="stack"><div class="head">{compact ? <h2>{span(at, to)}</h2> : <div><h1>{span(at, to)}</h1><p class="muted">{plural(evs.filter(e => e.kind === 'meeting').length, 'meeting')}, {plural(new Set(evs.filter(e => e.kind === 'leave').flatMap(e => e.who)).size, 'person', 'people')} on leave</p></div>}
      <div class="row push">{!compact && <Seg label="Range" value={weeks} onPick={setWeeks} options={[[1, '1 week'], [2, '2 weeks'], [4, '4 weeks']]} />}<WeekNav at={at} set={setAt} /><Btn go={!compact} icon="plus" onClick={() => setEdit(blank(at <= t0 && t0 <= to ? t0 : at, [S.me]))}>Add</Btn></div></div>
    {!compact && <div class="row wideg">{SHOW.map(([k, l]) => <Check checked={on(k)} onChange={v => setOff(v ? off.filter(x => x !== k) : [...off, k])}>{l}</Check>)}</div>}
    {!events || !ready ? <Loading /> : <div class="cal" tabIndex="0" role="region" aria-label="Team timeline" style={{ '--n': n, '--dw': weeks === 1 ? '120px' : '84px' }}><div class="cal-r cal-h"><div class="cal-p" /><div class="cal-t">{days.map(d => <div class={d === t0 ? 'now' : ''}><b>{fmt(d, { weekday: 'short' })}</b> <span class="num">{fmt(d)}</span></div>)}</div></div>{S.people.map(row)}</div>}
    {edit && <EventDialog x={edit} onClose={() => setEdit(null)} />}</section>;
}
function EventDialog({ x, onClose }) {
  const S = useS(), ro = x.id && !S.mgr && x.by !== S.me, [d, set] = useState(x), up = y => set({ ...d, ...y }), v = f => e => up({ [f]: e.currentTarget.value }), leave = d.kind === 'leave';
  if (ro) return <Dialog title={x.title || 'Leave'} onClose={onClose}><p>{fmt(x.date, { weekday: 'long', day: 'numeric', month: 'long' })}{x.end && x.end > x.date ? ` to ${fmt(x.end, { weekday: 'long', day: 'numeric', month: 'long' })}` : ''}{x.start && `, ${x.start} to ${x.endT}`}</p><p>{x.who.includes('*') ? 'Everyone' : x.who.map(S.name).join(', ')}</p>{x.notes && <p class="pre">{x.notes}</p>}<p class="muted sm">Added by {S.name(x.by)}</p></Dialog>;
  const save = e => { e.preventDefault(); if (!d.who.length) return toast('Choose who it is for'); if (leave && d.end && d.end < d.date) return toast('The last day is before the first day'); if (!leave && d.start && d.endT <= d.start) return toast('The end time needs to be after the start');
    const { id, day: _d, last: _l, ...r } = d; write(['set', `${S.path}/events/${id || uid()}`, { ...r, title: d.title.trim(), notes: d.notes.trim(), who: leave && !S.mgr ? [S.me] : d.who, ...(leave ? { start: '', endT: '', repeat: 'once' } : { end: '' }) }]); onClose(); };
  return <Dialog title={x.id ? 'Edit' : 'Add to calendar'} onClose={onClose}><form class="stack" onSubmit={save}><Seg label="Kind" value={d.kind} onPick={kind => up({ kind })} options={[['meeting', 'Meeting'], ['leave', 'Leave']]} />
    <Field label={leave ? 'Note (the team can see this)' : 'Title'}><input class="in" required={!leave} maxLength="100" value={d.title} onInput={v('title')} /></Field>
    <div class="two"><Field label={leave ? 'First day' : 'Date'}><input class="in" type="date" required value={d.date} onInput={v('date')} /></Field>
      {leave ? <Field label="Last day"><input class="in" type="date" value={d.end || d.date} onInput={v('end')} /></Field> : <><Field label="Repeats"><select class="in" value={d.repeat} onChange={v('repeat')}><option value="once">Does not repeat</option><option value="workday">Every working day</option><option value="weekly">Every week</option><option value="monthly">Every month</option></select></Field>
        <Field label="Starts"><input class="in" type="time" required value={d.start} onInput={v('start')} /></Field><Field label="Ends"><input class="in" type="time" required value={d.endT} onInput={v('endT')} /></Field>{d.repeat !== 'once' && <Field label="Repeat until (optional)"><input class="in" type="date" min={d.date} value={d.until} onInput={v('until')} /></Field>}</>}</div>
    {(S.mgr || !leave) && <People people={S.people} value={d.who} onChange={who => up({ who })} legend={leave ? 'Who is away' : 'With'} />}
    {!leave && <><Field label="Notes"><textarea class="in" rows="3" value={d.notes} onInput={v('notes')} /></Field><div class="field"><span>Colour</span><Swatches value={d.color} onPick={color => up({ color })} /></div></>}
    <div class="row">{x.id && <Btn bad icon="trash" onClick={async () => { if (x.repeat !== 'once' && !await ask(`Delete ${x.title}?`, 'This deletes every repeat of it.')) return; const { id, ...r } = x; write(['del', `${S.path}/events/${id}`]); onClose(); toast('Deleted', x.by === S.me ? () => write(['set', `${S.path}/events/${id}`, r]) : undefined); }}>Delete</Btn>}<button class="btn go push">Save</button></div></form></Dialog>;
}
