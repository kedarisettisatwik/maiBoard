import { useEffect, useRef, useState } from 'preact/hooks';
import { addRow, addRowsOps, comment, editOp, editRow, giveRow, trashRow, useRows, useS, useWatch, write, writeAll } from './store.js';
import { C, COLORS, TYPES, col3, fmt, isDate, label, mkOpt, opt, overdue, parse, parseTSV, plural, shown, sortRows, stamp, titleCols, titleOf, toTSV, today } from './lib.js';
import { Btn, Check, Chip, Dialog, Empty, Field, Ic, Loading, Menu, Seg, copy, toast } from './ui.jsx';

const WIDTH = { text: 190, long: 280, select: 150, date: 140, number: 110, check: 100, link: 230 };
export const canEdit = (S, t, r) => t.owner === S.me || (t.open && (S.mgr || r.by === S.me));
export const canAdd = (S, t) => t.owner === S.me || t.open;
const saveTable = (S, t, x) => write(['update', `${S.path}/tables/${t.id}`, x]);

export function Cell({ t, c, r, ro, onOptions }) {
  const S = useS(), v = r.c[c.id] ?? '', a = { 'aria-label': c.name, 'data-f': c.id, 'data-r': r.id };
  if (ro) return c.type === 'select' ? <div class="pickw">{v && <Chip c={col3(opt(c, v)?.color)}>{label(c, v)}</Chip>}</div>
    : c.type === 'link' && /^https?:\/\//.test(v) ? <div class="cell"><a href={v} target="_blank" rel="noopener">{v}</a></div> : <div class={`cell ${c.type === 'date' || c.type === 'number' ? 'num' : ''}`}>{shown(c, v)}</div>;
  const set = x => editRow(S, t, r, { [c.id]: x });
  if (c.type === 'select') return <div class="pickw"><select class="pick" {...a} data-c={col3(opt(c, v)?.color)} value={v} onChange={e => { const x = e.currentTarget.value; if (x === '+') { e.currentTarget.value = v; onOptions(c.id); } else set(x); }}>
    <option value="">Select</option>{c.options.map(o => <option value={o.id}>{o.label}</option>)}{onOptions && <option value="+">Edit options…</option>}</select></div>;
  if (c.type === 'check') return <div class="tick"><input type="checkbox" {...a} checked={!!v} onChange={e => set(e.currentTarget.checked || '')} /></div>;
  /* keyed on the stored value, so another person's change replaces what is shown */
  const p = { ...a, key: v, class: `cell${v === '' ? ' blank' : ''}`, defaultValue: v, onBlur: e => { const x = e.currentTarget.value.trim(); if (x !== v) set(x); } };
  if (c.type === 'long') return <textarea rows="1" {...p} />;
  if (c.type === 'link') return <div class="url"><input inputMode="url" {...p} />{/^https?:\/\//.test(v) && <a href={v} target="_blank" rel="noopener" aria-label="Open link"><Ic n="go" /></a>}</div>;
  return <input type={c.type} step={c.type === 'number' ? 'any' : undefined} {...p} />;
}

export function TableBlock({ t, view, onView }) {
  const S = useS(), { rows: all, ready } = useRows([t]), rows = all[t.id] || [];
  const [q, setQ] = useState(''), [who, setWho] = useState(''), [sort, setSort] = useState(null), [max, setMax] = useState(200), [fields, setFields] = useState(null), box = useRef();
  const own = t.owner === S.me, add = canAdd(S, t), multi = new Set(rows.map(r => r.by)).size > 1 || (t.open && !t.own);
  const ql = q.trim().toLowerCase();
  const seen = sortRows(t, rows.filter(r => (!who || r.by === who) && (!ql || S.name(r.by).toLowerCase().includes(ql) || t.cols.some(c => label(c, r.c[c.id]).toLowerCase().includes(ql)))), sort, S.name), show = seen.slice(0, max);
  const focusNew = useRef('');
  useEffect(() => { if (!focusNew.current) return; const el = box.current?.querySelector(`[data-r="${focusNew.current}"]`); if (el) { focusNew.current = ''; el.scrollIntoView({ block: 'nearest' }); el.focus(); } });
  const plus = (c = {}) => { setQ(''); setSort(null); setWho(''); setMax(m => Math.max(m, rows.length + 1)); focusNew.current = addRow(S, t, c); };
  const editFields = own ? id => setFields(id || true) : null;
  const paste = e => {
    const el = e.target.closest('[data-f]'); if (!el) return; const text = e.clipboardData.getData('text/plain').replace(/\r?\n$/, '');
    if (!/[\t\n]/.test(text) || (el.tagName === 'TEXTAREA' && !text.includes('\t'))) return;
    e.preventDefault(); const cols = structuredClone(t.cols), r0 = seen.findIndex(r => r.id === el.dataset.r), c0 = cols.findIndex(c => c.id === el.dataset.f), fresh = [], ops = []; let lost = 0;
    parseTSV(text).forEach((line, i) => { const r = seen[r0 + i], vals = {}; line.forEach((x, j) => { const c = cols[c0 + j], v = c ? parse(c, x, own) : null; if (v === null) lost++; else vals[c.id] = v; });
      if (!r) fresh.push(vals); else if (canEdit(S, t, r)) { const op = editOp(S, { ...t, cols }, r, vals); if (op) ops.push(op); } else lost += line.length; });
    if (own && JSON.stringify(cols) !== JSON.stringify(t.cols)) ops.unshift(['update', `${S.path}/tables/${t.id}`, { cols }]);
    writeAll([...ops, ...addRowsOps(S, t, fresh)]); toast(lost ? `Pasted. ${plural(lost, 'value')} did not fit and ${lost === 1 ? 'was' : 'were'} skipped.` : 'Pasted');
  };
  const key = e => { const el = e.target; if (e.key !== 'Enter' || e.shiftKey || !el.classList.contains('cell')) return; e.preventDefault(); const td = el.closest('td'), n = td.parentElement.nextElementSibling?.cells[td.cellIndex]?.querySelector('[data-f]'); el.blur(); n?.focus(); };
  const colMenu = (c, i) => { const mv = n => () => { const cols = [...t.cols]; cols.splice(i, 1); cols.splice(i + n, 0, c); saveTable(S, t, { cols }); };
    return [['Sort up', () => setSort({ col: c.id, dir: 1 })], ['Sort down', () => setSort({ col: c.id, dir: -1 })], sort && ['Clear sorting', () => setSort(null)], own && i > 0 && ['Move left', mv(-1)], own && i < t.cols.length - 1 && ['Move right', mv(1)], own && ['Edit field', () => editFields(c.id)]]; };
  const arrow = id => sort?.col === id && <Ic n={sort.dir > 0 ? 'up' : 'down'} />, aria = id => (sort?.col === id ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined);
  const body = !ready ? <Loading /> : view === 'board' ? <Board t={t} rows={seen} plus={add && plus} editFields={editFields} />
    : !rows.length ? <Empty title="No rows yet" action={add && <Btn go icon="plus" onClick={() => plus()}>Add row</Btn>}>{add ? 'Add a row and type, or copy cells in Excel and paste them into it.' : 'Rows appear here when they are added.'}</Empty>
      : <><div class="grid" onPaste={paste} onKeyDown={key}><table style={{ width: t.cols.reduce((n, c) => n + (c.w || WIDTH[c.type]), 48 + (multi ? 150 : 0)) }}>
        <colgroup><col style={{ width: 48 }} />{multi && <col style={{ width: 150 }} />}{t.cols.map(c => <col style={{ width: c.w || WIDTH[c.type] }} />)}</colgroup>
        <thead><tr><th class="stick"><span class="sr">Open</span></th>{multi && <th aria-sort={aria('_by')}><button onClick={() => setSort({ col: '_by', dir: sort?.col === '_by' ? -sort.dir : 1 })}><span>Person</span>{arrow('_by')}</button></th>}
          {t.cols.map((c, i) => <th aria-sort={aria(c.id)}><Menu cls="th" items={colMenu(c, i)}><span>{c.name}</span>{arrow(c.id)}</Menu></th>)}</tr></thead>
        <tbody>{show.map((r, i) => { const ro = !canEdit(S, t, r), tint = col3(opt(t.cols.find(c => c.id === t.colorBy), r.c[t.colorBy])?.color); return <tr key={r.id} class={ro ? 'ro' : ''}>
          <th class="stick"><button class="num" aria-label={`Open ${titleOf(t, r)}${r.cc ? `, ${plural(r.cc, 'comment')}` : ''}`} onClick={() => S.openRow(t.id, r.id)}>{r.cc ? <Ic n="chat" /> : i + 1}</button></th>
          {multi && <td data-c={tint}><div class="cell">{S.name(r.by)}</div></td>}
          {t.cols.map(c => <td data-c={tint} class={c.due && overdue(t, r) && isDate(r.c[c.id]) && r.c[c.id] < today() ? 'late' : ''}><Cell t={t} c={c} r={r} ro={ro} onOptions={editFields} /></td>)}</tr>; })}</tbody></table></div>
        <div class="row under">{add && <Btn bare icon="plus" onClick={() => plus()}>Add row</Btn>}{seen.length > max && <Btn onClick={() => setMax(max + 500)}>Show more of {seen.length} rows</Btn>}{!seen.length && <span class="muted">Nothing matches.</span>}</div></>;
  return <section class="tb" ref={box}><div class="head"><h2>{t.name}</h2><Seg label="View" value={view} onPick={onView} options={[['table', 'Table', 'table'], ['board', 'Board', 'board']]} />
    <div class="row push"><input class="in q" type="search" placeholder="Search" aria-label={`Search ${t.name}`} value={q} onInput={e => setQ(e.currentTarget.value)} />
      {multi && <select class="in auto" aria-label="Show rows of" value={who} onChange={e => setWho(e.currentTarget.value)}><option value="">Everyone</option>{S.people.map(p => <option value={p.email}>{p.name}</option>)}</select>}
      <Menu label={`More for ${t.name}`} items={[['Copy rows for Excel', () => copy(toTSV(t, seen, S.name), 'Copied. Paste it into Excel.')], own && ['Fields and options', () => setFields(true)]]} />
      {own && <Btn onClick={() => setFields(true)}>Fields</Btn>}</div></div>
    {body}{fields && <Fields t={t} rows={rows} focus={fields} onClose={() => setFields(null)} />}</section>;
}

function Board({ t, rows, plus, editFields }) {
  const S = useS(), [over, setOver] = useState(null), g = t.cols.find(c => c.id === t.group && c.type === 'select') || t.cols.find(c => c.type === 'select');
  if (!g) return <Empty title="A board needs a select field" action={editFields && <Btn go onClick={() => editFields()}>Edit fields</Btn>}>Each option becomes a column, like To do, Doing and Done.</Empty>;
  const lanes = [...g.options, ...(rows.some(r => !opt(g, r.c[g.id])) ? [{ id: '', label: 'Not set', color: '' }] : [])], tc = titleCols(t);
  const move = (id, lane) => { const r = rows.find(r => r.id === id); if (r && canEdit(S, t, r)) editRow(S, t, r, { [g.id]: lane }); };
  /* shortcut: native drag has no touch support; on a phone, open the card and change its field */
  return <div class="board">{lanes.map((o, li) => { const rs = rows.filter(r => (opt(g, r.c[g.id])?.id || '') === o.id);
    return <section class={`lane ${over === o.id ? 'over' : ''}`} aria-label={o.label} onDragOver={e => { e.preventDefault(); setOver(o.id); }} onDragLeave={e => !e.currentTarget.contains(e.relatedTarget) && setOver(null)} onDrop={e => { e.preventDefault(); setOver(null); move(e.dataTransfer.getData('text/plain'), o.id); }}>
      <header><Chip c={col3(o.color)}>{o.label}</Chip><span class="num muted">{rs.length}</span>{plus && <Btn bare class="push" icon="plus" label={`Add a card to ${o.label}`} onClick={() => plus({ [g.id]: o.id })} />}</header>
      {rs.map(r => { const ok = canEdit(S, t, r), rest = t.cols.filter(c => c !== g && c !== tc[0] && label(c, r.c[c.id])), txt = rest.filter(c => c.type === 'text' || c.type === 'long'), oth = rest.filter(c => !txt.includes(c));
        return <article key={r.id} data-r={r.id} class="kc" draggable={ok} tabIndex="0" role="button" aria-label={`${titleOf(t, r)}. ${S.name(r.by)}.${ok ? ' Alt and arrow keys move it.' : ''}`} onDragStart={e => e.dataTransfer.setData('text/plain', r.id)} onClick={() => S.openRow(t.id, r.id)}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); S.openRow(t.id, r.id); } if (e.altKey && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); const n = lanes[li + (e.key === 'ArrowRight' ? 1 : -1)]; if (n) move(r.id, n.id); } }}>
          <b>{shown(tc[0], r.c[tc[0].id]) || 'Untitled'}</b>{txt.map(c => <p>{r.c[c.id]}</p>)}<div class="det"><span>{S.name(r.by)}</span>{oth.map(c => (c.type === 'select' ? <Chip c={col3(opt(c, r.c[c.id])?.color)}>{label(c, r.c[c.id])}</Chip> : <span class={c.due && overdue(t, r) ? 'late' : ''}>{c.name} {shown(c, r.c[c.id])}</span>))}{r.cc > 0 && <span class="cc"><Ic n="chat" />{r.cc}</span>}</div></article>; })}</section>; })}</div>;
}

export function RowDialog({ t, id, onClose }) {
  const S = useS(), { rows, ready } = useRows([t]), r = rows[t.id]?.find(x => x.id === id), [text, setText] = useState('');
  const [comments] = useWatch([[`${S.path}/tables/${t.id}/rows/${id}/comments`]]);
  if (!ready) return null;
  if (!r) return <Dialog title="Row not found" onClose={onClose}><p>It was deleted, or it is not shared with you.</p></Dialog>;
  const ro = !canEdit(S, t, r), reach = S.people.filter(p => p.email !== S.me && ((t.open && !t.own) || p.mgr || p.email === r.by));
  const send = e => { e.preventDefault(); const x = text.trim(); if (!x) return; const low = x.toLowerCase();
    comment(S, t, r, x, reach.filter(p => p.email === r.by || low.includes('@' + p.name.toLowerCase())).map(p => p.email)); setText(''); };
  const what = l => { if (l.del != null) return l.del ? 'deleted this row' : 'restored this row'; if (l.to) return `gave this row to ${S.name(l.to)}`;
    return l.ch.map(h => { const c = t.cols.find(c => c.id === h.f); return !c ? 'changed a removed field' : 'a' in h ? !shown(c, h.a) ? `set ${c.name} to ${shown(c, h.b)}` : !shown(c, h.b) ? `cleared ${c.name}, which was ${shown(c, h.a)}` : `changed ${c.name} from ${shown(c, h.a)} to ${shown(c, h.b)}` : `edited ${c.name}`; }).join(', '); };
  return <Dialog title={titleOf(t, r)} onClose={onClose}>
    {ro && <p class="muted sm">This row belongs to {S.name(r.by)}. You can comment on it.</p>}
    <div class="two">{t.cols.map(c => <div class={`field ${c.type === 'long' ? 'wide' : ''}`}><span>{c.name}</span><Cell t={t} c={c} r={r} ro={ro} /></div>)}
      {S.mgr && t.open && <Field label="Person"><select class="in" value={r.by} onChange={e => giveRow(S, t, r, e.currentTarget.value)}>{S.people.map(p => <option value={p.email}>{p.name}</option>)}{!S.people.some(p => p.email === r.by) && <option value={r.by}>{r.by}</option>}</select></Field>}</div>
    <section class="stack"><h3>Comments</h3>{!comments ? <Loading rows={1} /> : comments.sort((a, b) => a.at - b.at).map(c => <div class="cm"><b>{S.name(c.by)}</b> <span class="muted sm">{stamp(c.at)}</span><p>{c.text}</p></div>)}
      <form class="stack" onSubmit={send}><textarea class="in" rows="2" maxLength="2000" aria-label="Write a comment" placeholder="Write a comment" value={text} onInput={e => setText(e.currentTarget.value)} />
        <div class="row">{reach.slice(0, 12).map(p => <button type="button" class="btn bare sm" onClick={() => setText(x => `${x}${x && !/\s$/.test(x) ? ' ' : ''}@${p.name} `)}>@{p.name}</button>)}<button class="btn push" disabled={!text.trim()}>Comment</button></div></form></section>
    <details><summary>History</summary><ul class="hist">{[...r.log].reverse().map(l => <li><span class="num">{stamp(l.at)}</span> {S.name(l.by)} {what(l)}</li>)}<li><span class="num">{fmt(r.made)}</span> {S.name(r.made_by)} added this row</li></ul></details>
    <div class="row">{!ro && <Btn bad icon="trash" onClick={() => { onClose(); trashRow(S, t, r, true); toast('Row deleted', () => trashRow(S, t, r, false)); }}>Delete</Btn>}<Btn go class="push" onClick={onClose}>Done</Btn></div></Dialog>;
}

/* works on a draft and saves in one go, so the team never sees a half-edited table */
export function Fields({ t, rows, focus, onClose }) {
  const S = useS(), [d, set] = useState(() => structuredClone({ name: t.name, cols: t.cols, group: t.group || '', colorBy: t.colorBy || '' })), sel = d.cols.filter(c => c.type === 'select');
  useEffect(() => { document.getElementById('f-' + focus)?.scrollIntoView({ block: 'center' }); }, []);
  const up = f => set(x => { const y = structuredClone(x); f(y); return y; }), col = (i, f) => up(y => f(y.cols[i], y));
  const save = async () => {
    const cols = d.cols.map(c => ({ ...c, name: c.name.trim() || 'Untitled', options: c.type === 'select' ? c.options.filter(o => o.label.trim()) : [], due: c.type === 'date' && !!c.due })), ops = [], nt = { ...t, cols }; let lost = 0;
    const turned = cols.filter(c => { const o = t.cols.find(x => x.id === c.id); return o && o.type !== c.type; });
    if (turned.length) for (const r of rows) { const vals = {}; for (const c of turned) { const v = parse(c, label(t.cols.find(x => x.id === c.id), r.c[c.id]), true); if (v === null) lost++; vals[c.id] = v ?? ''; } const op = editOp(S, nt, r, vals); if (op) ops.push(op); }
    onClose();
    await writeAll([['update', `${S.path}/tables/${t.id}`, { name: d.name.trim() || t.name, cols, group: d.group, colorBy: d.colorBy }], ...ops]);
    if (lost) toast(`${plural(lost, 'value')} did not fit the new type and ${lost === 1 ? 'was' : 'were'} cleared. The old text is in each row’s history.`);
  };
  return <Dialog title="Fields and options" onClose={onClose}><Field label="Table name"><input class="in" value={d.name} maxLength="60" onInput={e => { const v = e.currentTarget.value; up(y => { y.name = v; }); }} /></Field>
    {d.cols.map((c, i) => <div class="fe" id={'f-' + c.id} key={c.id}><div class="line"><input class="in" aria-label="Field name" value={c.name} onInput={e => { const v = e.currentTarget.value; col(i, c => { c.name = v; }); }} />
      <select class="in" aria-label={`Type of ${c.name}`} value={c.type} onChange={e => { const v = e.currentTarget.value; col(i, c => { c.type = v; }); }}>{Object.entries(TYPES).map(([k, v]) => <option value={k}>{v}</option>)}</select>
      <div class="row tight"><Btn bare icon="up" label={`Move ${c.name} up`} disabled={!i} onClick={() => up(y => { y.cols.splice(i - 1, 0, ...y.cols.splice(i, 1)); })} /><Btn bare icon="down" label={`Move ${c.name} down`} disabled={i === d.cols.length - 1} onClick={() => up(y => { y.cols.splice(i + 1, 0, ...y.cols.splice(i, 1)); })} /><Btn bare icon="trash" label={`Delete ${c.name}`} disabled={d.cols.length < 2} onClick={() => up(y => { y.cols.splice(i, 1); })} /></div></div>
      {c.type === 'select' && <div class="opts">{c.options.map((o, j) => <div key={o.id}><Menu cls="sw" label={`Colour of ${o.label}`} items={COLORS.map(k => [k, () => col(i, c => { c.options[j].color = k; })])}><span data-c={o.color} class="dot" /></Menu><input class="in" aria-label="Option name" value={o.label} onInput={e => { const v = e.currentTarget.value; col(i, c => { c.options[j].label = v; }); }} />
        <Check checked={o.done} onChange={v => col(i, c => { c.options[j].done = v; })}>Finished</Check><Btn bare icon="x" label={`Delete option ${o.label}`} onClick={() => col(i, c => { c.options.splice(j, 1); })} /></div>)}
        <div><span /><Btn onClick={() => col(i, c => { c.options.push(mkOpt('', COLORS.find(k => !c.options.some(o => o.color === k)) || 'grey')); })} icon="plus">Add option</Btn></div></div>}
      <div class="row">{c.type === 'date' && <Check checked={c.due} onChange={v => col(i, c => { c.due = v; })}>This is a due date: show it on the calendar</Check>}<Check checked={c.rep} onChange={v => col(i, c => { c.rep = v; })}>Show in the weekly report</Check></div></div>)}
    <div class="row"><Btn icon="plus" onClick={() => up(y => { y.cols.push(C('New field')); })}>Add field</Btn></div>
    {sel.length > 0 && <div class="two"><Field label="Board columns come from"><select class="in" value={d.group} onChange={e => { const v = e.currentTarget.value; up(y => { y.group = v; }); }}>{sel.map(c => <option value={c.id}>{c.name}</option>)}</select></Field>
      <Field label="Colour rows by"><select class="in" value={d.colorBy} onChange={e => { const v = e.currentTarget.value; up(y => { y.colorBy = v; }); }}><option value="">Nothing</option>{sel.map(c => <option value={c.id}>{c.name}</option>)}</select></Field></div>}
    <div class="row end"><Btn onClick={onClose}>Cancel</Btn><Btn go onClick={save}>Save fields</Btn></div></Dialog>;
}
