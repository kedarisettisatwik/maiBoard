/* Pure helpers: dates, field types, paste, periods, targets, weekly report. No Firebase, no DOM. */
export const COLORS = ['grey', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'violet', 'pink'];
export const TYPES = { text: 'Text', long: 'Long text', select: 'Select', date: 'Date', number: 'Number', check: 'Checkbox', link: 'Link' };
export const uid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16);
export const col3 = c => (COLORS.includes(c) ? c : '');

/* dates: local days as yyyy-mm-dd strings, which compare and sort as text */
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const add = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
export const diff = (a, b) => Math.round((day(b) - day(a)) / 864e5);
export const today = () => iso(new Date());
export const monday = s => add(s, -((day(s).getDay() + 6) % 7));
export const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s || '');
export const fmt = (s, o = { day: 'numeric', month: 'short' }) => (isDate(s) ? day(s).toLocaleDateString('en-GB', o) : '');
export const long = s => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
export const stamp = ms => new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const span = (a, b) => `${fmt(a, a.slice(0, 7) === b.slice(0, 7) ? { day: 'numeric' } : undefined)} to ${fmt(b, { day: 'numeric', month: 'short', year: 'numeric' })}`;
export const plural = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`;

/* fields */
const DONE = /^(done|resolved|closed|completed?|finished|approved|shipped)$/i;
export const mkOpt = (label, color) => ({ id: uid(), label, color, done: DONE.test(label) });
export const O = (...a) => a.map(x => mkOpt(...x));
export const C = (name, type = 'text', x = {}) => ({ id: uid(), name, type, options: [], rep: false, due: type === 'date' && /due|deadline/i.test(name), ...x });
export const finished = (t, r) => t.cols.some(c => c.type === 'select' && opt(c, r.c[c.id])?.done);
export const dues = (t, r) => t.cols.filter(c => c.type === 'date' && c.due && isDate(r.c[c.id])).map(c => r.c[c.id]);
export const overdue = (t, r, d = today()) => !finished(t, r) && dues(t, r).some(x => x < d);
export const opt = (c, v) => c?.options.find(o => o.id === v);
export const label = (c, v) => (c.type === 'select' ? opt(c, v)?.label || '' : c.type === 'check' ? (v ? 'Yes' : '') : String(v ?? ''));
export const shown = (c, v) => (c.type === 'date' ? fmt(v) : label(c, v));
export const titleCols = t => t.cols.slice(0, t.cols[0]?.type === 'text' && t.cols[1]?.type === 'text' ? 2 : 1);
export const titleOf = (t, r) => titleCols(t).map(c => shown(c, r.c[c.id])).filter(Boolean).join(' ') || 'Untitled';

export function parseDate(t) {
  t = t.trim(); let m, y, mo, d;
  if ((m = t.match(/^(\d{4})-(\d\d?)-(\d\d?)/))) [, y, mo, d] = m;
  else if ((m = t.match(/^(\d\d?)[/.-](\d\d?)[/.-](\d{4}|\d\d)\b/))) { [, d, mo, y] = m; if (+mo > 12) [d, mo] = [mo, d]; }
  else if ((m = t.match(/^(\d\d?)[ -]([a-z]{3})[a-z]*[ ,-]+(\d{4}|\d\d)\b/i))) { d = m[1]; y = m[3]; mo = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2].toLowerCase()) / 3 + 1; }
  else return '';
  y = +y < 100 ? 2000 + +y : +y; const x = new Date(y, mo - 1, d);
  return x.getMonth() === mo - 1 && x.getDate() === +d ? iso(x) : '';
}
/* Text to a stored value; null means it does not fit. addOption: only a table's owner may grow its option list. */
export function parse(c, t, addOption = false) {
  t = String(t ?? '').trim(); if (!t) return '';
  if (c.type === 'select') {
    let o = c.options.find(o => o.label.toLowerCase() === t.toLowerCase());
    if (!o && !addOption) return null;
    if (!o) c.options.push((o = mkOpt(t, COLORS.find(k => !c.options.some(o => o.color === k)) || 'grey')));
    return o.id;
  }
  if (c.type === 'check') return /^(yes|y|true|1|x|done)$/i.test(t) ? true : /^(no|n|false|0)$/i.test(t) ? '' : null;
  if (c.type === 'number') { const n = t.replace(/[,\s₹$€£]/g, ''); return n !== '' && isFinite(n) ? n : null; }
  if (c.type === 'date') return parseDate(t) || null;
  return c.type === 'long' ? t : t.replace(/\s*\n\s*/g, ' ');
}
export function parseTSV(t) {
  const rows = [[]]; let v = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { v += '"'; i++; } else q = false; } else v += ch; }
    else if (ch === '"' && !v) q = true;
    else if (ch === '\t') { rows.at(-1).push(v); v = ''; }
    else if (ch === '\n') { rows.at(-1).push(v); v = ''; rows.push([]); }
    else if (ch !== '\r') v += ch;
  }
  rows.at(-1).push(v);
  return rows.filter(r => r.some(x => x.trim()));
}
export function fromPaste(text) {
  const [h, ...body] = parseTSV(text), n = Math.max(h.length, ...body.map(r => r.length));
  const cols = Array.from({ length: n }, (_, i) => {
    const v = body.map(r => (r[i] || '').trim()).filter(Boolean), set = new Set(v.map(x => x.toLowerCase())), all = f => v.length && v.every(f);
    const type = i === 0 || !v.length ? 'text' : all(parseDate) ? 'date' : all(x => /^-?(0|[1-9][\d,]*)(\.\d+)?$/.test(x)) ? 'number'
      : all(x => /^https?:\/\//.test(x)) ? 'link' : v.some(x => x.length > 60) ? 'long' : set.size <= 8 && v.length >= set.size * 2 && v.every(x => x.length <= 24) ? 'select' : 'text';
    return C((h[i] || '').trim() || 'Column ' + (i + 1), type, type === 'select' ? { rep: true } : {});
  });
  return { cols, rows: body.map(r => Object.fromEntries(cols.map((c, i) => [c.id, parse(c, r[i], true) ?? '']))) };
}
export const toTSV = (t, rows, name) => [['Person', ...t.cols.map(c => c.name)], ...rows.map(r => [name(r.by), ...t.cols.map(c => label(c, r.c[c.id]))])]
  .map(r => r.map(x => (/["\t\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x)).join('\t')).join('\n');

/* sorting value: '' sorts last whichever way the column runs */
export function sortRows(t, rows, sort, name) {
  const c = t.cols.find(c => c.id === sort?.col);
  if (!c && sort?.col !== '_by') return [...rows].sort((a, b) => a.n - b.n);
  const k = r => { if (!c) return name(r.by).toLowerCase(); const v = r.c[c.id];
    return c.type === 'select' ? (opt(c, v) ? c.options.indexOf(opt(c, v)) : '') : c.type === 'number' ? (v === '' || v == null ? '' : +v) : c.type === 'check' ? (v ? 1 : 0) : String(v ?? '').toLowerCase(); };
  return [...rows].sort((a, b) => { const x = k(a), y = k(b); if (x === '' || y === '') return (x === '') - (y === ''); return (typeof x === 'number' ? x - y : x.localeCompare(y, undefined, { numeric: true })) * sort.dir; });
}

/* Repeating forms, tasks and targets need no server: the period is worked out from today's date. */
export const REPEATS = { once: 'One time', daily: 'Every day', workday: 'Every working day, Monday to Friday', weekly: 'Every week', monthly: 'Every month' };
const lastOf = m => iso(new Date(+m.slice(0, 4), +m.slice(5, 7), 0));
/* the turn of x that day d falls in: { period, due }, or null when there is none */
export function turn(x, d = today()) {
  if (x.repeat === 'once') return { period: 'once', due: x.date || '' };
  let due, period;
  if (x.repeat === 'weekly') { period = monday(d); due = add(period, diff(monday(x.date), x.date)); }
  else if (x.repeat === 'monthly') { period = d.slice(0, 7); const end = lastOf(period); due = period + x.date.slice(7); if (due > end) due = end; }
  else { if (x.repeat === 'workday' && [0, 6].includes(day(d).getDay())) return null; period = due = d; }
  return due < x.date || (x.until && due > x.until) ? null : { period, due };
}
/* the periods a repeating thing can be in today, for asking the database only about those */
export const periods = (d = today()) => ['once', d, monday(d), d.slice(0, 7)].filter((x, i, a) => a.indexOf(x) === i);
export const falls = (x, d) => (x.repeat === 'once' ? x.date === d : turn(x, d)?.due === d);
export const isFor = (x, email) => x.who.includes('*') || x.who.includes(email);

export const EVERY = { week: 'Week', month: 'Month', quarter: 'Quarter' };
export function range(every, d = today()) {
  if (every === 'week') return [monday(d), add(monday(d), 6)];
  if (every === 'month') return [d.slice(0, 7) + '-01', lastOf(d)];
  const q = Math.floor((+d.slice(5, 7) - 1) / 3) * 3;
  return [`${d.slice(0, 5)}${pad(q + 1)}-01`, iso(new Date(+d.slice(0, 4), q + 3, 0))];
}
/* the day a row reached the wanted option: its last logged move there, else the day it was made */
export const reached = (r, f, v) => { const l = r.log.findLast(l => l.ch?.some(c => c.f === f && c.b === v)); return l ? iso(new Date(l.at)) : r.made; };
export function progress(t, rows, d = today()) {
  const [a, b] = range(t.every, d);
  let done;
  if (!t.table) done = t.done?.p === a ? +t.done.v || 0 : 0;
  else {
    const hit = (rows || []).filter(r => r.by === t.who && (!t.col || r.c[t.col] === t.opt)).filter(r => { const x = t.col ? reached(r, t.col, t.opt) : r.made; return x >= a && x <= b; });
    done = t.sum ? hit.reduce((n, r) => n + (+r.c[t.sum] || 0), 0) : hit.length;
  }
  done = Math.round(done * 100) / 100;
  const elapsed = (diff(a, d) + 1) / (diff(a, b) + 1);
  /* a day's grace, so nobody is behind on Monday morning */
  const state = done >= t.goal ? 'Reached' : done / t.goal < elapsed - Math.max(.1, 1 / (diff(a, b) + 1)) ? 'Behind' : 'On pace';
  return { done, state, from: a, to: b, part: Math.min(1, done / t.goal) };
}

/* charts */
export function groups(t, rows, by, measure, name) {
  const val = rs => (measure ? Math.round(rs.reduce((n, r) => n + (+r.c[measure] || 0), 0) * 100) / 100 : rs.length);
  const c = t.cols.find(c => c.id === by), m = new Map(), put = (k, r) => (m.get(k) || m.set(k, []).get(k)).push(r);
  if (by === '_made' || c?.type === 'date') {
    const ds = rows.map(r => [by === '_made' ? r.made : r.c[by], r]).filter(([d]) => isDate(d)).sort((a, b) => a[0].localeCompare(b[0]));
    if (!ds.length) return [];
    const first = ds[0][0], last = ds.at(-1)[0], n = diff(first, last), step = n <= 21 ? 'day' : n <= 182 ? 'week' : 'month';
    const key = d => (step === 'day' ? d : step === 'week' ? monday(d) : d.slice(0, 7) + '-01'), out = [];
    for (const [d, r] of ds) put(key(d), r);
    for (let k = key(first); k <= last && out.length < 400; k = step === 'day' ? add(k, 1) : step === 'week' ? add(k, 7) : add(lastOf(k), 1))
      out.push({ key: k, label: step === 'month' ? fmt(k, { month: 'short', year: '2-digit' }) : fmt(k), value: val(m.get(k) || []) });
    return out;
  }
  if (c?.type === 'select') { for (const r of rows) put(opt(c, r.c[by])?.id || '', r); return [...c.options, { id: '', label: 'Not set', color: 'grey' }].filter(o => o.id || m.has('')).map(o => ({ key: o.id, label: o.label, color: o.color, value: val(m.get(o.id) || []) })); }
  for (const r of rows) put(c ? label(c, r.c[by]) || 'Not set' : name(r.by), r);
  return [...m].map(([k, rs]) => ({ key: k, label: k, value: val(rs) })).sort((a, b) => b.value - a.value);
}

/* weekly report: a row belongs to a week if it was added or changed in it */
const on = l => iso(new Date(l.at));
/* what a field held at the end of a past day: undo any change logged after it */
export const valueAt = (r, f, end) => { for (const l of r.log) if (on(l) > end) { const c = l.ch?.find(c => c.f === f && 'a' in c); if (c) return c.a; } return r.c[f]; };
export function weekOf(tables, rowsOf, from, who) {
  const to = add(from, 6);
  return tables.map(t => ({ t, items: (rowsOf(t.id) || []).filter(r => !r.del && (!who || r.by === who) && Object.values(r.c).some(Boolean)).map(r => ({
    r, days: [...new Set([r.made, ...r.log.map(on)])].filter(d => d >= from && d <= to).sort(),
  })).filter(x => x.days.length).map(x => ({ ...x, parts: t.cols.filter(c => c.rep && !titleCols(t).includes(c)).map(c => {
    const v = valueAt(x.r, c.id, to), old = x.r.log.filter(l => on(l) >= from && on(l) <= to).flatMap(l => l.ch || []).find(k => k.f === c.id && 'a' in k);
    return { c, v, was: c.type === 'select' && old && old.a !== v ? opt(c, old.a) : null };
  }).filter(p => label(p.c, p.v)) })) })).filter(g => g.items.length);
}
export function reportText(from, people, tables, rowsOf, events, notes) {
  const to = add(from, 6), out = [`Weekly report, ${span(from, to)}`];
  for (const p of people) {
    const gs = weekOf(tables, rowsOf, from, p.email), ms = events.filter(e => e.kind === 'meeting' && isFor(e, p.email)), n = notes[p.email];
    if (!gs.length && !ms.length && !n) { if (people.length > 1) out.push('', p.name, '- Nothing recorded'); continue; }
    if (people.length > 1) out.push('', p.name.toUpperCase());
    for (const g of gs) out.push('', `${g.t.name} (${g.items.length})`, ...g.items.map(x => '- ' + [titleOf(g.t, x.r), ...x.parts.map(q => `${q.c.name}: ${shown(q.c, q.v).replace(/\s*\n\s*/g, ' ')}${q.was ? ` (was ${q.was.label})` : ''}`)].join('; ')));
    if (ms.length) out.push('', `Meetings (${ms.length})`, ...byMeeting(ms).map(m => `- ${m.title}: ${m.when}`));
    if (n) out.push('', 'Notes', n);
  }
  return out.join('\n');
}
/* repeats of one meeting read as one line */
export const byMeeting = ms => [...Map.groupBy(ms, m => m.id).values()].map(l => ({ ...l[0], when: `${l.map(m => fmt(m.day, { weekday: 'short', day: 'numeric', ...(l.length > 1 ? {} : { month: 'short' }) })).join(', ')}${l[0].start ? `, ${l[0].start} to ${l[0].endT}` : ''}` }));
/* events laid out on the days from a to b, repeats included */
export function eventsIn(events, a, b) {
  const out = [];
  for (const e of events) {
    const len = e.end && e.end > e.date ? diff(e.date, e.end) : 0;
    for (let d = add(a, -len); d <= b; d = add(d, 1)) if (falls(e, d)) out.push({ ...e, day: d, last: add(d, len) });
  }
  return out.sort((x, y) => (x.day + (x.start || '')).localeCompare(y.day + (y.start || '')));
}

/* quizzes: long answers are read by a person, so they carry no mark */
const norm = s => String(s ?? '').trim().toLowerCase();
export const marked = (q, key) => q.type !== 'long' && q.type !== 'rating' && key?.[q.id] != null && key[q.id].length !== 0;
export function isRight(q, key, a) {
  const k = key[q.id];
  if (q.type === 'multi') return Array.isArray(a) && a.length === k.length && k.every(x => a.includes(x));
  return q.type === 'short' ? norm(a) === norm(k) : a === k;
}
export const score = (f, key, a) => { const qs = f.questions.filter(q => marked(q, key)); return { right: qs.filter(q => isRight(q, key, a[q.id])).length, of: qs.length }; };
export const cleanEmail = s => { const e = String(s).trim().toLowerCase(); return /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(e) ? e : ''; };
