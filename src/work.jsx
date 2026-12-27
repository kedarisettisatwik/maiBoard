import { useState } from 'preact/hooks';
import { alertOp, forMe, useRows, useS, useUnion, useWatch, write } from './store.js';
import { EVERY, REPEATS, add, dues, finished, fmt, isFor, iso, long, monday, overdue, periods, plural, progress, span, titleOf, today, turn, uid } from './lib.js';
import { Scene } from './scene.jsx';
import { Avatar, Btn, Dialog, Empty, Field, Loading, People, ask, cheer, toast } from './ui.jsx';

/* tasks and forms this person can see, each with today's turn and who has finished it */
export function useTurns(kind) {
  const S = useS(), d = today(), log = kind === 'tasks' ? 'done' : 'responses', ref = kind === 'tasks' ? 'task' : 'form';
  const items = useUnion([...forMe(S, kind), ...(kind === 'tasks' && !S.mgr ? [[`${S.path}/tasks`, ['by', '==', S.me]]] : [])]);
  const [marks] = useWatch([[`${S.path}/${log}`, ...(S.mgr ? [] : [['by', '==', S.me]]), ['period', 'in', periods(d)]]]);
  if (!items || !marks) return null;
  return items.filter(x => kind === 'tasks' || x.open || S.mgr).sort((a, b) => a.n - b.n).map(x => { const t = turn(x, d);
    return { ...x, turn: t, marks: t ? marks.filter(m => m[ref] === x.id && m.period === t.period) : [], people: S.people.filter(p => isFor(x, p.email)) }; });
}
export const waiting = (x, email) => x.turn && x.open !== false && isFor(x, email) && !x.marks.some(m => m.by === email);
export const dueText = x => { const d = x.turn?.due; return !d ? 'No due date' : d === today() ? 'Due today' : d < today() ? `Was due ${fmt(d)}` : `Due ${fmt(d, { weekday: 'short', day: 'numeric', month: 'short' })}`; };
export const tick = (S, x) => { const m = x.marks.find(m => m.by === S.me), id = `${x.id}_${S.me}_${x.turn.period}`;
  return write(m ? ['del', `${S.path}/done/${id}`] : ['set', `${S.path}/done/${id}`, { task: x.id, by: S.me, period: x.turn.period, at: Date.now() }]); };
export const RepeatFields = ({ x, up }) => <div class="two"><Field label="Repeats"><select class="in" value={x.repeat} onChange={e => up({ repeat: e.currentTarget.value })}>{Object.entries(REPEATS).map(([k, v]) => <option value={k}>{v}</option>)}</select></Field>
  <Field label={x.repeat === 'once' ? 'Due (optional)' : 'First due'}><input class="in" type="date" required={x.repeat !== 'once'} value={x.date} onInput={e => up({ date: e.currentTarget.value })} /></Field></div>;

export function Tasks({ compact }) {
  const S = useS(), list = useTurns('tasks'), [edit, setEdit] = useState(null);
  const mineOk = x => x.by === S.me;
  return <section class="stack"><div class="head">{compact ? <h2>Tasks</h2> : <div><h1>Tasks</h1><p class="muted">Repeating tasks come back by themselves each day, week or month</p></div>}<Btn class="push" go={!compact} icon="plus" onClick={() => setEdit({ title: '', notes: '', who: S.mgr ? ['*'] : [S.me], repeat: 'weekly', date: today(), until: '' })}>Add task</Btn></div>
    {!list ? <Loading /> : !list.length ? <Empty title="No tasks yet">{S.mgr ? 'Add something the team does once or on a schedule, like sending the Friday numbers.' : 'Tasks from your manager appear here. You can add your own too.'}</Empty>
      : <ul class="list">{list.map(x => <li key={x.id}>{waiting(x, S.me) || x.marks.some(m => m.by === S.me) ? <input type="checkbox" aria-label={`${x.title} done`} checked={x.marks.some(m => m.by === S.me)} onChange={e => { if (e.currentTarget.checked) cheer(e); tick(S, x); }} /> : <span class="gap" />}
        <div><b>{x.title}</b>{x.notes && <p class="muted sm">{x.notes}</p>}<div class="det"><span>{x.turn ? dueText(x) : 'Not due now'}</span><span>{REPEATS[x.repeat].split(',')[0]}</span>{S.mgr && x.turn && <span title={x.people.filter(p => !x.marks.some(m => m.by === p.email)).map(p => p.name).join(', ')}>{x.marks.length} of {x.people.length} done</span>}</div>
          {S.mgr && x.turn && x.marks.length < x.people.length && <p class="muted sm">Waiting for {x.people.filter(p => !x.marks.some(m => m.by === p.email)).map(p => p.name).join(', ')}</p>}</div>
        {mineOk(x) && <Btn bare onClick={() => setEdit(x)}>Edit</Btn>}</li>)}</ul>}
    {edit && <TaskDialog x={edit} onClose={() => setEdit(null)} />}</section>;
}
function TaskDialog({ x, onClose }) {
  const S = useS(), [d, set] = useState(x), up = y => set({ ...d, ...y });
  const save = e => { e.preventDefault(); if (!d.who.length) return toast('Choose who it is for'); const { title, notes, who, repeat, date, until } = d;
    write(['set', `${S.path}/tasks/${x.id || uid()}`, { title: title.trim(), notes: notes.trim(), who, repeat, date, until: until || '', by: S.me, n: x.n || Date.now() }]); onClose(); };
  return <Dialog title={x.id ? 'Edit task' : 'Add task'} onClose={onClose}><form class="stack" onSubmit={save}><Field label="Task"><input class="in" required maxLength="120" value={d.title} onInput={e => up({ title: e.currentTarget.value })} /></Field><RepeatFields x={d} up={up} />
    {S.mgr && <People people={S.people} value={d.who} onChange={who => up({ who })} />}<Field label="Notes"><textarea class="in" rows="2" value={d.notes} onInput={e => up({ notes: e.currentTarget.value })} /></Field>
    <div class="row">{x.id && <Btn bad icon="trash" onClick={async () => { if (await ask(`Delete ${x.title}?`, 'It disappears for everyone it was given to.', 'Delete task')) { write(['del', `${S.path}/tasks/${x.id}`]); onClose(); } }}>Delete</Btn>}<button class="btn go push">Save task</button></div></form></Dialog>;
}

export const useTargets = () => { const S = useS(); const [t] = useWatch([[`${S.path}/targets`, ...(S.mgr ? [] : [['who', '==', S.me]])]]);
  const tables = S.tables.filter(x => t?.some(y => y.table === x.id)), { rows, ready } = useRows(tables);
  return t && ready ? t.map(x => ({ ...x, lost: x.table && !tables.some(y => y.id === x.table), p: progress(x, rows[x.table]) })).sort((a, b) => a.n - b.n) : null; };
export function Targets({ compact }) {
  const S = useS(), list = useTargets(), [edit, setEdit] = useState(null), fresh = { name: '', who: [], goal: '', every: 'month', table: '', col: '', opt: '', sum: '' };
  const by = S.people.map(p => [p, list?.filter(t => t.who === p.email) || []]).filter(x => x[1].length);
  return <section class="stack"><div class="head">{compact ? <h2>Targets</h2> : <div><h1>Targets</h1><p class="muted">{S.mgr ? 'Progress counts itself from your tables' : 'Set by your manager'}</p></div>}{S.mgr && <Btn class="push" go={!compact} icon="plus" onClick={() => setEdit(fresh)}>Add target</Btn>}</div>
    {!list ? <Loading /> : !list.length ? <Empty title="No targets yet">{S.mgr ? 'Set a goal for a person, like 20 resolved tickets a month, and link it to a table.' : 'Targets your manager sets for you appear here.'}</Empty>
      : <div class="card flush">{by.map(([p, ts]) => <div class="tg"><h3 class="row"><Avatar name={p.name} />{p.name}</h3><ul>{ts.map(t => <li key={t.id}><div class="tn">{S.mgr ? <button class="lnk" onClick={() => setEdit({ ...t, who: [t.who] })}>{t.name}</button> : <b>{t.name}</b>}<span class="muted sm">{t.lost ? 'Its table is not available' : span(t.p.from, t.p.to)}</span></div>
        <div class="meter" role="progressbar" aria-label={t.name} aria-valuenow={t.p.done} aria-valuemin="0" aria-valuemax={t.goal}><i class="s0" style={{ transform: `scaleX(${t.p.part})` }} /></div>
        <span class="num">{!t.table ? <input class="in mini" type="number" min="0" step="any" aria-label={`${t.name} done so far`} key={t.p.done} defaultValue={t.p.done} onBlur={e => +e.currentTarget.value !== t.p.done && write(['update', `${S.path}/targets/${t.id}`, { done: { p: t.p.from, v: +e.currentTarget.value || 0 } }])} /> : t.p.done} of {t.goal}</span><span class={t.p.state === 'Behind' ? 'late' : ''}>{t.p.state}</span></li>)}</ul></div>)}</div>}
    {edit && <TargetDialog x={edit} onClose={() => setEdit(null)} />}</section>;
}
function TargetDialog({ x, onClose }) {
  const S = useS(), [d, set] = useState(x), up = y => set({ ...d, ...y }), t = S.tables.find(t => t.id === d.table), sels = t?.cols.filter(c => c.type === 'select') || [], fc = sels.find(c => c.id === d.col);
  const save = e => { e.preventDefault(); const who = d.who.includes('*') ? S.people.filter(p => !p.mgr).map(p => p.email) : d.who; if (!who.length) return toast('Choose at least one person');
    const v = { name: d.name.trim(), goal: +d.goal, every: d.every, table: d.table, col: d.col, opt: d.opt, sum: d.sum, n: x.n || Date.now(), done: x.done || null };
    write(...who.flatMap((w, i) => [['set', `${S.path}/targets/${x.id && !i ? x.id : uid()}`, { ...v, who: w }], ...(!x.id && w !== S.me ? [alertOp(S, w, `New target: ${v.name}, ${v.goal} each ${EVERY[v.every].toLowerCase()}`, '#/targets')] : [])])); onClose(); };
  return <Dialog title={x.id ? 'Edit target' : 'Add target'} onClose={onClose}><form class="stack" onSubmit={save}><Field label="Target"><input class="in" required maxLength="80" placeholder="Tickets resolved" value={d.name} onInput={e => up({ name: e.currentTarget.value })} /></Field>
    <div class="two"><Field label="Goal"><input class="in" type="number" min="0.01" step="any" required value={d.goal} onInput={e => up({ goal: e.currentTarget.value })} /></Field><Field label="Each"><select class="in" value={d.every} onChange={e => up({ every: e.currentTarget.value })}>{Object.entries(EVERY).map(([k, v]) => <option value={k}>{v}</option>)}</select></Field>
      <Field label="Count from"><select class="in" value={d.table} onChange={e => up({ table: e.currentTarget.value, col: '', opt: '', sum: '' })}><option value="">Typed in by the person</option>{S.tables.filter(t => t.open).map(t => <option value={t.id}>{t.name}</option>)}</select></Field>
      {t && <Field label="Measure"><select class="in" value={d.sum} onChange={e => up({ sum: e.currentTarget.value })}><option value="">Number of rows</option>{t.cols.filter(c => c.type === 'number').map(c => <option value={c.id}>Total {c.name}</option>)}</select></Field>}
      {t && <Field label="Only rows where"><select class="in" value={d.col} onChange={e => up({ col: e.currentTarget.value, opt: '' })}><option value="">Any row they add</option>{sels.map(c => <option value={c.id}>{c.name} becomes</option>)}</select></Field>}
      {fc && <Field label={fc.name}><select class="in" required value={d.opt} onChange={e => up({ opt: e.currentTarget.value })}><option value="">Choose</option>{fc.options.map(o => <option value={o.id}>{o.label}</option>)}</select></Field>}</div>
    {x.id ? <Field label="For"><select class="in" value={d.who[0]} onChange={e => up({ who: [e.currentTarget.value] })}>{S.people.map(p => <option value={p.email}>{p.name}</option>)}</select></Field> : <People people={S.people} value={d.who} onChange={who => up({ who })} legend="For (each person gets their own)" />}
    <div class="row">{x.id && <Btn bad icon="trash" onClick={() => { const { id, p, lost, ...v } = x; write(['del', `${S.path}/targets/${id}`]); onClose(); toast('Target deleted', () => write(['set', `${S.path}/targets/${id}`, { ...v, who: x.who[0] }])); }}>Delete</Btn>}<button class="btn go push">Save target</button></div></form></Dialog>;
}

export function Home() {
  const S = useS(), tasks = useTurns('tasks'), forms = useTurns('forms'), targets = useTargets(), open = S.tables.filter(t => t.open || t.owner === S.me), { rows, ready } = useRows(open), d = today();
  const todo = [...(S.mgr ? [] : forms || []).filter(x => waiting(x, S.me)).map(x => ({ ...x, form: true })), ...(tasks || []).filter(x => x.turn && isFor(x, S.me) && (waiting(x, S.me) || x.repeat !== 'once'))];
  const late = open.flatMap(t => (rows[t.id] || []).filter(r => r.by === S.me && !finished(t, r) && dues(t, r).some(x => x <= add(d, 7))).map(r => ({ t, r, due: dues(t, r).sort()[0] }))).sort((a, b) => a.due.localeCompare(b.due));
  const wk = monday(d), all = open.flatMap(t => (rows[t.id] || []).map(r => [t, r]));
  const team = S.mgr && S.people.filter(p => !p.mgr).map(p => { const mine = all.filter(([, r]) => r.by === p.email), stamps = all.flatMap(([, r]) => [...(r.made_by === p.email ? [r.n] : []), ...r.log.filter(l => l.by === p.email).map(l => l.at)]);
    return { p, late: mine.filter(([t, r]) => overdue(t, r)).length, behind: (targets || []).filter(t => t.who === p.email && t.p.state === 'Behind'), forms: (forms || []).filter(f => waiting(f, p.email)), tasks: (tasks || []).filter(f => f.turn?.due && f.turn.due <= d && waiting(f, p.email)), last: Math.max(0, ...stamps), week: stamps.filter(x => iso(new Date(x)) >= wk).length }; })
    .sort((a, b) => (b.late + b.behind.length + b.forms.length) - (a.late + a.behind.length + a.forms.length));
  const sum = f => team.reduce((a, x) => a + f(x), 0), tally = S.mgr ? ready && targets && forms && team.length > 0 && [[sum(x => x.late), 'overdue rows'], [sum(x => x.behind.length), 'targets behind'], [sum(x => x.forms.length), 'form answers missing'], [sum(x => x.week), 'updates this week']]
    : ready && targets && tasks && forms && [[late.filter(x => x.due < d).length, 'overdue rows'], [todo.filter(x => waiting(x, S.me)).length, 'things to do'], [targets.filter(t => t.p.state === 'Reached').length, `of ${plural(targets.length, 'target')} reached`]];
  const n = (x, bad) => <td class={`num ${x && bad ? 'late' : x ? '' : 'muted'}`}>{x}</td>;
  return <><header class="banner"><Scene /><div><h1>{long(d)}</h1><p>{S.team.name}</p></div></header>
    {tally && <dl class="tally">{tally.map(([n, l], i) => <div style={{ '--i': i }}><dd>{n}</dd><dt>{l}</dt></div>)}</dl>}
    {S.mgr && (!ready || !targets ? <Loading /> : !team.length ? <Empty title="Add your team" action={<a class="btn go" href="#/team">Add people</a>}>Enter each person’s name and email. When they sign up with that email, they see the tabs you build.</Empty>
      : <section class="stack"><h2>Needs attention</h2><div class="grid"><table class="plain"><thead><tr><th>Person</th><th>Overdue rows</th><th>Behind target</th><th>Forms to answer</th><th>Tasks due</th><th>Updates this week</th><th>Last update</th></tr></thead>
        <tbody>{team.map(x => <tr><th><span class="row"><Avatar name={x.p.name} />{x.p.name}</span></th>{n(x.late, 1)}<td class={x.behind.length ? 'late' : 'num muted'}>{x.behind.map(t => t.name).join(', ') || 0}</td><td class={x.forms.length ? '' : 'num muted'}>{x.forms.map(f => f.title).join(', ') || 0}</td>{n(x.tasks.length, 1)}{n(x.week)}<td class={x.last && iso(new Date(x.last)) >= wk ? '' : 'late'}>{x.last ? fmt(iso(new Date(x.last)), { weekday: 'short', day: 'numeric', month: 'short' }) : x.p.joined ? 'Nothing yet' : 'Not signed up'}</td></tr>)}</tbody></table></div></section>)}
    <div class="cols"><section class="stack"><h2>Your to-do</h2>{!tasks || !forms ? <Loading /> : !todo.length ? <p class="muted">Nothing waiting for you.</p> : <ul class="list">{todo.map(x => <li key={x.id}>{x.form ? <span class="gap" /> : <input type="checkbox" aria-label={`${x.title} done`} checked={!waiting(x, S.me)} onChange={e => { if (e.currentTarget.checked) cheer(e); tick(S, x); }} />}<div><b class={x.form || waiting(x, S.me) ? '' : 'struck'}>{x.title}</b><div class="det"><span class={x.turn.due && x.turn.due < d && waiting(x, S.me) ? 'late' : ''}>{dueText(x)}</span></div></div>{x.form && <a class="btn" href={`#/forms/${x.id}`}>{x.kind === 'quiz' ? 'Take quiz' : 'Answer'}</a>}</li>)}</ul>}</section>
      <section class="stack"><h2>Due in the next 7 days</h2>{!ready ? <Loading /> : !late.length ? <p class="muted">None of your rows are due soon.</p> : <ul class="list">{late.map(({ t, r, due }) => <li key={r.id}><span class="gap" /><div><button class="lnk" onClick={() => S.openRow(t.id, r.id)}>{titleOf(t, r)}</button><div class="det"><span>{t.name}</span><span class={due < d ? 'late' : ''}>{due < d ? `Overdue since ${fmt(due)}` : due === d ? 'Today' : fmt(due, { weekday: 'long' })}</span></div></div></li>)}</ul>}</section></div>
    {!S.mgr && <Targets compact />}</>;
}
