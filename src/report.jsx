import { useState } from 'preact/hooks';
import { useRows, useS, useWatch, write } from './store.js';
import { add, byMeeting, col3, eventsIn, isFor, label, monday, opt, plural, reportText, shown, span, titleOf, today, weekOf } from './lib.js';
import { WeekNav, useEvents } from './calendar.jsx';
import { Avatar, Btn, Chip, Loading, copy } from './ui.jsx';

export function Report() {
  const S = useS(), [w, setW] = useState(monday(today())), [who, setWho] = useState(S.mgr ? '' : S.me), tables = S.tables.filter(t => t.open), { rows, ready } = useRows(tables), events = useEvents();
  const [notes] = useWatch([[`${S.path}/reports`, ...(S.mgr ? [] : [['by', '==', S.me]]), ['week', '==', w]]]);
  if (!ready || !events || !notes) return <Loading />;
  const to = add(w, 6), people = S.people.filter(p => (who ? p.email === who : true)), evs = eventsIn(events, w, to), nmap = Object.fromEntries(notes.map(n => [n.by, n.text])), own = notes.find(n => n.by === S.me)?.text || '', rowsOf = id => rows[id];
  const save = e => { const text = e.currentTarget.value.trim(); if (text !== own) write(['set', `${S.path}/reports/${S.me}_${w}`, { by: S.me, week: w, text }]); };
  return <section class="stack"><div class="head"><div><h1>{span(w, to)}</h1><p class="muted">Built from the rows each person added or changed</p></div><div class="row push">{S.mgr && <select class="in auto" aria-label="Report for" value={who} onChange={e => setWho(e.currentTarget.value)}><option value="">Whole team</option>{S.people.map(p => <option value={p.email}>{p.name}</option>)}</select>}<WeekNav at={w} set={setW} /><Btn go icon="copy" onClick={() => copy(reportText(w, people, tables, rowsOf, evs, nmap), 'Report copied. Paste it into your mail or chat.')}>Copy report</Btn></div></div>
    <div class="report"><div class="stack">{people.map(p => { const gs = weekOf(tables, rowsOf, w, p.email), ms = evs.filter(e => e.kind === 'meeting' && isFor(e, p.email)), n = gs.reduce((a, g) => a + g.items.length, 0);
      return <article class="sheet" key={p.email}><header class="row"><Avatar name={p.name} /><h2>{p.name}</h2><span class="muted sm push">{n || ms.length ? `${plural(n, 'row')}, ${plural(ms.length, 'meeting')}` : 'Nothing recorded'}</span></header>
        {gs.map(g => <section><h3>{g.t.name}</h3><ul>{g.items.map(x => <li key={x.r.id}><button class="lnk" onClick={() => S.openRow(g.t.id, x.r.id)}>{titleOf(g.t, x.r)}</button>{x.parts.length > 0 && <div class="det">{x.parts.map(q => (q.c.type === 'select' ? <span>{q.was && `${q.was.label} to `}<Chip c={col3(opt(q.c, q.v)?.color)}>{label(q.c, q.v)}</Chip></span> : <span>{['text', 'long'].includes(q.c.type) ? '' : `${q.c.name} `}{shown(q.c, q.v)}</span>))}</div>}</li>)}</ul></section>)}
        {ms.length > 0 && <section><h3>Meetings</h3><ul>{byMeeting(ms).map(m => <li>{m.title}<div class="det"><span>{m.when}</span></div></li>)}</ul></section>}
        {nmap[p.email] && <section><h3>Notes</h3><p class="pre">{nmap[p.email]}</p></section>}</article>; })}</div>
      <label class="field"><span>{S.mgr ? 'Your notes for this week' : 'Anything else for your manager'}</span><textarea class="in" rows="7" key={w + own} defaultValue={own} onBlur={save} placeholder="Blockers, plans for next week, leave" /><small>Saves when you click away</small></label></div></section>;
}
