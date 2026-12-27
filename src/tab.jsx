import { useState } from 'preact/hooks';
import { addRowsOps, dropTables, useRows, useS, write, writeAll } from './store.js';
import { COLORS, col3, fromPaste, groups, plural, uid } from './lib.js';
import { TEMPLATES, blankCols } from './templates.js';
import { TableBlock } from './table.jsx';
import { Targets, Tasks } from './work.jsx';
import { Calendar } from './calendar.jsx';
import { Btn, Check, Dialog, Empty, Field, Loading, Hue, Menu, Seg, ask, toast } from './ui.jsx';

export const VIS = { team: ['Whole team', 'Everyone sees every row. People edit only their own rows.'], own: ['Own rows only', 'Each person sees only the rows they added. You see all of them.'], private: ['Only me', 'Nobody else can open this tab.'] };
const visOf = t => (!t.open ? 'private' : t.own ? 'own' : 'team');
const flags = (v, shared) => ({ open: v !== 'private', own: v === 'own', shared: v === 'private' && !!shared });
const Vis = ({ mgr, v, shared, set }) => (mgr
  ? <fieldset class="who col"><legend>Who can see it</legend>{Object.entries(VIS).map(([k, [n, d]]) => <label class="chk"><input type="radio" name="vis" checked={v === k} onChange={() => set(k, false)} /><span><b>{n}</b><br /><span class="muted sm">{d}</span></span></label>)}</fieldset>
  : <fieldset class="who col"><legend>Who can see it</legend><p class="sm muted">Only you, unless you share it.</p><Check checked={shared} onChange={x => set('private', x)}>Share with manager</Check></fieldset>);

export function NewTab({ onClose }) {
  const S = useS(), [v, setV] = useState([S.mgr ? 'team' : 'private', false]), [tpl, setTpl] = useState('blank');
  const make = e => { e.preventDefault(); const id = uid(), { tables, blocks } = TEMPLATES[tpl].make(), f = { ...flags(...v), owner: S.me };
    write(['set', `${S.path}/tabs/${id}`, { name: e.currentTarget.elements.name.value.trim() || TEMPLATES[tpl].name, n: Date.now(), ...f, blocks: blocks.map(b => ({ id: uid(), ...b })) }],
      ...tables.map(({ id: k, ...t }) => ['set', `${S.path}/tables/${k}`, { ...t, tab: id, ...f }]));
    onClose(); location.hash = '#/t/' + id; };
  return <Dialog title="New tab" onClose={onClose}><form class="stack" onSubmit={make}><Field label="Tab name"><input class="in" name="name" maxLength="40" required /></Field>
    <fieldset class="who col"><legend>Start from</legend>{Object.entries(TEMPLATES).map(([k, t]) => <label class="chk"><input type="radio" name="tpl" checked={tpl === k} onChange={() => setTpl(k)} /><span><b>{t.name}</b> <span class="muted sm">{t.about}</span></span></label>)}</fieldset>
    <Vis mgr={S.mgr} v={v[0]} shared={v[1]} set={(a, b) => setV([a, b])} /><div class="row end"><button class="btn go">Create tab</button></div></form></Dialog>;
}

export function TabPage({ tab }) {
  const S = useS(), own = tab.owner === S.me, [design, setDesign] = useState(false), [dlg, setDlg] = useState(null);
  const mine = S.tables.filter(t => t.tab === tab.id), save = blocks => write(['update', `${S.path}/tabs/${tab.id}`, { blocks }]);
  const put = (i, x) => save(tab.blocks.map((b, j) => (j === i ? { ...b, ...x } : b))), mv = (i, n) => { const b = [...tab.blocks]; b.splice(i + n, 0, ...b.splice(i, 1)); save(b); };
  const remove = async (b, i) => {
    const t = b.type === 'table' && S.tables.find(t => t.id === b.table), left = tab.blocks.filter((_, j) => j !== i);
    if (t && !left.some(x => x.type === 'table' && x.table === t.id)) {
      if (!await ask(`Delete ${t.name}?`, 'This deletes the table with all its rows, comments and history, for everyone. It cannot be undone.', 'Delete table')) return;
      await save(left.filter(x => x.table !== t.id)); dropTables(S, [t]);
    } else { save(left); toast('Block removed', () => save(tab.blocks)); }
  };
  const [vn] = VIS[visOf(tab)];
  return <><div class="head"><div><h1>{tab.name}</h1><p class="muted sm">{own ? (tab.shared ? 'Only you and your manager' : S.mgr || !tab.open ? vn : '') : tab.open ? (tab.own ? 'You see only your own rows' : 'Shared with the whole team') : `${S.name(tab.owner)} shared this with you`}</p></div>
    {own && <div class="row push"><Btn onClick={() => setDlg('settings')}>Tab settings</Btn>{design ? <><Btn icon="plus" onClick={() => setDlg({ new: true })}>Add block</Btn><Btn go onClick={() => setDesign(false)}>Finish editing</Btn></> : <Btn icon="edit" onClick={() => setDesign(true)}>Edit layout</Btn>}</div>}</div>
    {!tab.blocks.length && <Empty title="This tab is empty" action={own && <Btn go icon="plus" onClick={() => { setDesign(true); setDlg({ new: true }); }}>Add block</Btn>}>{own ? 'Add a table first, then charts that read from it.' : 'Nothing has been added here yet.'}</Empty>}
    <div class="blocks">{tab.blocks.map((b, i) => <div key={b.id} class={`block ${b.w === 'half' ? 'half' : ''} ${design ? 'design' : ''}`} data-c={col3(b.bg)}>
      {design && <div class="row tools"><Btn bare icon="up" label="Move up" disabled={!i} onClick={() => mv(i, -1)} /><Btn bare icon="down" label="Move down" disabled={i === tab.blocks.length - 1} onClick={() => mv(i, 1)} />
        <Seg label="Width" value={b.w} onPick={w => put(i, { w })} options={[['half', 'Half'], ['full', 'Full']]} />{['chart', 'number', 'note'].includes(b.type) && <Btn bare onClick={() => setDlg({ block: b, i })}>Edit</Btn>}<Menu text="Background" icon="" cls="btn bare" items={['', ...COLORS].map(c => [<Hue c={c} />, () => put(i, { bg: c })])} /><Btn bare bad icon="trash" class="push" label="Remove block" onClick={() => remove(b, i)} /></div>}
      <Block b={b} put={x => design && put(i, x)} /></div>)}</div>
    {dlg === 'settings' && <TabSettings tab={tab} tables={mine} onClose={() => setDlg(null)} />}
    {dlg?.new && <BlockDialog tab={tab} tables={mine} onClose={() => setDlg(null)} onSave={b => save([...tab.blocks, b])} />}
    {dlg?.block && <BlockDialog tab={tab} tables={mine} edit={dlg.block} onClose={() => setDlg(null)} onSave={b => put(dlg.i, b)} />}</>;
}
function Block({ b, put }) {
  const S = useS(), t = S.tables.find(t => t.id === b.table), [view, setView] = useState(b.view);
  if (b.type === 'note') return <div class="notebox">{b.title && <h2>{b.title}</h2>}<p>{b.text}</p></div>;
  if (b.type === 'targets') return <Targets compact />;
  if (b.type === 'tasks') return <Tasks compact />;
  if (b.type === 'calendar') return <Calendar compact />;
  if (!t) return <Empty title={b.title || 'Table'}>Its table was deleted, or it is not shared with you.</Empty>;
  if (b.type === 'table') return <TableBlock t={t} view={view} onView={v => { setView(v); put({ view: v }); }} />;
  return b.type === 'number' ? <NumberBlock b={b} t={t} /> : <Chart b={b} t={t} />;
}
const pick = (b, rows) => (b.col && b.opt ? rows.filter(r => r.c[b.col] === b.opt) : rows);
const nf = n => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
function NumberBlock({ b, t }) {
  const { rows, ready } = useRows([t]); if (!ready) return <Loading rows={2} />;
  const rs = pick(b, rows[t.id]);
  return <div class="card stat"><h3>{b.title}</h3><p class="fig">{nf(b.measure ? rs.reduce((n, r) => n + (+r.c[b.measure] || 0), 0) : rs.length)}</p><p class="muted sm">{b.measure ? `Total ${t.cols.find(c => c.id === b.measure)?.name || ''} in` : 'Rows in'} {t.name}</p></div>;
}
function Chart({ b, t }) {
  const S = useS(), { rows, ready } = useRows([t]); if (!ready) return <Loading />;
  const g = groups(t, pick(b, rows[t.id]), b.by, b.measure, S.name), sum = g.reduce((n, x) => n + x.value, 0), max = Math.max(1, ...g.map(x => x.value)), unit = b.measure ? t.cols.find(c => c.id === b.measure)?.name || 'Total' : 'Rows';
  const none = <p class="muted">Nothing to show yet. It fills in as rows are added to {t.name}.</p>;
  let body;
  if (!g.length || !sum) body = none;
  else if (b.kind === 'line') body = <Line g={g} max={max} name={`${b.title}, ${unit}`} />;
  else if (b.kind === 'split') body = <><div class="split" role="img" aria-label={g.map(x => `${x.label} ${nf(x.value)}`).join(', ')}>{g.filter(x => x.value > 0).map((x, i) => <span data-c={x.color || ''} class={x.color ? '' : 's' + (i % 5)} style={{ flexGrow: x.value }} title={`${x.label}: ${nf(x.value)}`} />)}</div>
    <ul class="key">{g.filter(x => x.value > 0).map((x, i) => <li><span data-c={x.color || ''} class={`dot ${x.color ? '' : 's' + (i % 5)}`} />{x.label}<b class="num">{nf(x.value)}</b><span class="num muted">{Math.round(x.value / sum * 100)}%</span></li>)}</ul></>;
  else body = <ul class="bars">{g.slice(0, 20).map(x => <li><span class="bl">{x.label}</span><span class="bt"><i data-c={x.color || ''} class={x.color ? '' : 's0'} style={{ transform: `scaleX(${Math.max(0, x.value) / max})` }} /></span><b class="num">{nf(x.value)}</b></li>)}{g.length > 20 && <li class="muted sm">and {g.length - 20} more</li>}</ul>;
  return <div class="card"><div class="row"><h3>{b.title}</h3><span class="muted sm push">{t.own && !S.mgr ? 'Your rows' : unit}</span></div>{body}</div>;
}
function Line({ g, max, name }) {
  const [at, setAt] = useState(null), W = 600, H = 180, top = 12, n = g.length, x = i => (n === 1 ? W / 2 : 8 + i / (n - 1) * (W - 16)), step = Math.max(1, Math.ceil(max / 4)), hi = Math.ceil(max / step) * step, y = v => top + (1 - v / hi) * (H - top - 4), p = at ?? n - 1;
  const move = e => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width * W - 8) / (W - 16) * (n - 1))))); };
  return <figure class="line"><div class="row sm"><span class="muted">{g[p].label}</span><b class="num">{nf(g[p].value)}</b></div>
    <div class="plot"><div class="ys num">{Array.from({ length: Math.round(hi / step) + 1 }, (_, i) => <span style={{ top: `${y(i * step) / H * 100}%` }}>{nf(i * step)}</span>)}</div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${name}: ${g.slice(-60).map(q => `${q.label} ${nf(q.value)}`).join(', ')}`} onPointerMove={move} onPointerLeave={() => setAt(null)}>
        {Array.from({ length: Math.round(hi / step) + 1 }, (_, i) => <path class="gl" d={`M0 ${y(i * step)}H${W}`} />)}<path class="ln" d={'M' + g.map((q, i) => `${x(i)} ${y(q.value)}`).join('L')} />{at !== null && <path class="gl at" d={`M${x(p)} ${top}V${H - 4}`} />}</svg>
      <i class="pt" style={{ left: `calc(40px + (100% - 40px) * ${x(p) / W})`, top: `${y(g[p].value) / H * 100}%` }} /></div>
    <div class="row xs num muted"><span>{g[0].label}</span>{n > 1 && <span class="push">{g[n - 1].label}</span>}</div></figure>;
}

const KINDS = { table: ['Table or board', 'Rows people fill in'], chart: ['Chart', 'Draws from a table'], number: ['Number', 'One count or total'], calendar: ['Calendar', 'This week for the team'], targets: ['Targets', 'Goals and progress'], tasks: ['Tasks', 'Recurring and one-time to-dos'], note: ['Note', 'Text, like instructions'] };
function BlockDialog({ tab, tables, edit, onClose, onSave }) {
  const S = useS(), [type, setType] = useState(edit?.type || (S.tables.length ? '' : 'table')), [b, set] = useState(edit || { title: '', by: '', kind: 'bar', measure: '', col: '', opt: '', text: '', table: tables[0]?.id || '', view: 'table' }), [paste, setPaste] = useState(''), up = x => set({ ...b, ...x });
  const val = f => e => up({ [f]: e.currentTarget.value }), done = x => { onSave({ id: uid(), w: type === 'number' || type === 'chart' ? 'half' : 'full', ...x, type }); onClose(); };
  if (!type) return <Dialog title="Add block" onClose={onClose}><div class="kinds">{Object.entries(KINDS).map(([k, [n, d]]) => <button type="button" onClick={() => (['calendar', 'targets', 'tasks'].includes(k) ? (onSave({ id: uid(), type: k, w: 'full' }), onClose()) : setType(k))}><b>{n}</b><span class="muted sm">{d}</span></button>)}</div></Dialog>;
  if (type === 'note') return <Dialog title="Note" onClose={onClose}><form class="stack" onSubmit={e => { e.preventDefault(); done(b); }}><Field label="Heading"><input class="in" value={b.title} onInput={val('title')} maxLength="80" /></Field><Field label="Text"><textarea class="in" rows="6" required value={b.text} onInput={val('text')} /></Field><div class="row end"><button class="btn go">Save note</button></div></form></Dialog>;
  if (type === 'table') {
    const make = e => { e.preventDefault(); if (b.src) return done({ table: b.src, view: b.view }); const id = uid(), p = paste.trim() ? fromPaste(paste) : { cols: blankCols(), rows: [] };
      const { open, own, shared, owner } = tab, t = { name: b.title.trim(), tab: tab.id, cols: p.cols, group: p.cols.find(c => c.type === 'select')?.id || '', colorBy: '', open, own, shared, owner };
      /* the rows' rules read the table, so it has to exist first */
      write(['set', `${S.path}/tables/${id}`, t]).then(ok => ok && writeAll(addRowsOps(S, { ...t, id }, p.rows))); done({ table: id, view: b.view }); };
    return <Dialog title="Table or board" onClose={onClose}><form class="stack" onSubmit={make}>
      {tables.length > 0 && <Field label="Use"><select class="in" value={b.src || ''} onChange={val('src')}><option value="">A new table</option>{tables.map(t => <option value={t.id}>Another view of {t.name}</option>)}</select></Field>}
      {!b.src && <Field label="Name"><input class="in" required maxLength="60" value={b.title} onInput={val('title')} /></Field>}
      <div class="field"><span>Show as</span><Seg label="Show as" value={b.view} onPick={view => up({ view })} options={[['table', 'Table', 'table'], ['board', 'Board', 'board']]} /></div>
      {!b.src && <Field label="Paste from Excel, with the heading row (optional)" hint="Field types are worked out from what you paste. Dates are read day first. Without it you start with Title, Status, Due and Notes, and can change them."><textarea class="in" rows="4" value={paste} onInput={e => setPaste(e.currentTarget.value)} /></Field>}
      <div class="row end"><button class="btn go">Add table</button></div></form></Dialog>;
  }
  const t = S.tables.find(t => t.id === b.table), nums = t?.cols.filter(c => c.type === 'number') || [], sels = t?.cols.filter(c => c.type === 'select') || [], fc = sels.find(c => c.id === b.col), dated = b.by === '_made' || t?.cols.find(c => c.id === b.by)?.type === 'date';
  if (!S.tables.length) return <Dialog title={KINDS[type][0]} onClose={onClose}><p>Add a table first. Charts and numbers read from it.</p></Dialog>;
  return <Dialog title={KINDS[type][0]} onClose={onClose}><form class="stack" onSubmit={e => { e.preventDefault(); done({ ...b, by: b.by || '_by', kind: b.kind === 'line' && !dated ? 'bar' : b.kind }); }}>
    <Field label="Title"><input class="in" required maxLength="60" value={b.title} onInput={val('title')} /></Field>
    <div class="two"><Field label="From table"><select class="in" required value={b.table} onChange={e => up({ table: e.currentTarget.value, by: '', measure: '', col: '', opt: '' })}><option value="">Choose</option>{S.tables.map(t => <option value={t.id}>{t.name}</option>)}</select></Field>
      <Field label="Measure"><select class="in" value={b.measure} onChange={val('measure')}><option value="">Number of rows</option>{nums.map(c => <option value={c.id}>Total {c.name}</option>)}</select></Field>
      {type === 'chart' && <><Field label="Group by"><select class="in" value={b.by || '_by'} onChange={val('by')}><option value="_by">Person</option><option value="_made">Day added</option>{t?.cols.filter(c => ['select', 'date', 'text', 'check'].includes(c.type)).map(c => <option value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Chart"><select class="in" value={b.kind} onChange={val('kind')}><option value="bar">Bars</option><option value="line" disabled={!dated}>Line over time{dated ? '' : ' (group by a date)'}</option><option value="split">Share of the total</option></select></Field></>}
      <Field label="Only rows where"><select class="in" value={b.col} onChange={e => up({ col: e.currentTarget.value, opt: '' })}><option value="">All rows</option>{sels.map(c => <option value={c.id}>{c.name} is</option>)}</select></Field>
      {fc && <Field label={fc.name}><select class="in" required value={b.opt} onChange={val('opt')}><option value="">Choose</option>{fc.options.map(o => <option value={o.id}>{o.label}</option>)}</select></Field>}</div>
    <div class="row end"><button class="btn go">{edit ? 'Save' : 'Add'}</button></div></form></Dialog>;
}
function TabSettings({ tab, tables, onClose }) {
  const S = useS(), [v, setV] = useState([visOf(tab), tab.shared]), i = S.tabs.findIndex(t => t.id === tab.id);
  const save = e => { e.preventDefault(); const f = flags(...v); write(['update', `${S.path}/tabs/${tab.id}`, { ...f, name: e.currentTarget.elements.name.value.trim() || tab.name }], ...tables.map(t => ['update', `${S.path}/tables/${t.id}`, f])); onClose(); };
  const mv = n => { const o = S.tabs.map(t => t.id), a = o.indexOf(tab.id); o.splice(a + n, 0, ...o.splice(a, 1)); write(['update', S.path, { order: o }]); };
  const del = async () => { if (!await ask(`Delete ${tab.name}?`, `This deletes the tab${tables.length ? ` and ${plural(tables.length, 'table')} with all rows, comments and history` : ''}${tab.open ? ', for everyone' : ''}. It cannot be undone.`, 'Delete tab')) return;
    onClose(); location.hash = '#/home'; if (await dropTables(S, tables)) write(['del', `${S.path}/tabs/${tab.id}`]); };
  return <Dialog title="Tab settings" onClose={onClose}><form class="stack" onSubmit={save}><Field label="Tab name"><input class="in" name="name" required maxLength="40" value={tab.name} /></Field>
    <Vis mgr={S.mgr} v={v[0]} shared={v[1]} set={(a, b) => setV([a, b])} />
    {S.mgr && S.tabs.length > 1 && <div class="field"><span>Position in the menu</span><div class="row"><Btn disabled={i <= 0} onClick={() => mv(-1)}>Move earlier</Btn><Btn disabled={i === S.tabs.length - 1} onClick={() => mv(1)}>Move later</Btn></div></div>}
    <div class="row"><Btn bad icon="trash" onClick={del}>Delete tab</Btn><button class="btn go push">Save</button></div></form></Dialog>;
}
