import { useEffect, useState } from 'preact/hooks';
import { alertOp, readKey, useS, useWatch, write } from './store.js';
import { REPEATS, fmt, isFor, isRight, marked, plural, score, span, add, stamp, today, uid } from './lib.js';
import { RepeatFields, dueText, useTurns, waiting } from './work.jsx';
import { Btn, Check, Chip, Dialog, Empty, Field, Loading, People, Seg, ask, cheer, toast } from './ui.jsx';

const Q = { choice: 'Pick one', multi: 'Pick several', short: 'Short answer', long: 'Long answer', rating: 'Rating, 1 to 5' };
const ptext = (f, p) => (f.repeat === 'weekly' ? span(p, add(p, 6)) : p.length === 10 ? fmt(p, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : p.length === 7 ? fmt(p + '-01', { month: 'long', year: 'numeric' }) : 'One time');

export function Forms({ id }) {
  const S = useS(), list = useTurns('forms'), [edit, setEdit] = useState(null);
  if (!list) return <Loading />;
  if (id) { const f = list.find(f => f.id === id); if (!f) return <Empty title="Form not found" action={<a class="btn" href="#/forms">All forms</a>}>It was closed or deleted.</Empty>;
    return S.mgr ? <Results f={f} onEdit={() => setEdit(f)} edit={edit} close={() => setEdit(null)} /> : <Answer key={f.id} f={f} />; }
  return <section class="stack"><div class="head"><div><h1>Forms</h1><p class="muted">{S.mgr ? 'Quizzes and feedback, one time or repeating' : 'From your manager'}</p></div>{S.mgr && <Btn go class="push" icon="plus" onClick={() => setEdit({})}>New form</Btn>}</div>
    {!list.length ? <Empty title="No forms yet">{S.mgr ? 'Make a quiz or ask for feedback. People see it on their home page and under the bell.' : 'When your manager sends a form, it appears here and under the bell.'}</Empty>
      : <ul class="list">{list.map(f => { const got = f.marks.length, need = f.people.filter(p => !p.mgr).length; return <li key={f.id}><span class="gap" /><div><a class="lnk" href={`#/forms/${f.id}`}>{f.title}</a><div class="det"><span>{f.kind === 'quiz' ? 'Quiz' : 'Feedback'}, {plural(f.questions.length, 'question')}</span><span>{REPEATS[f.repeat].split(',')[0]}</span><span>{!f.open ? 'Closed' : f.turn ? dueText(f) : 'Not due now'}</span></div></div>
        {S.mgr ? <span class="num">{got} of {need} answered</span> : waiting(f, S.me) ? <a class="btn go" href={`#/forms/${f.id}`}>{f.kind === 'quiz' ? 'Take quiz' : 'Answer'}</a> : <Chip c="grey">{f.turn ? 'Answered' : 'Not due now'}</Chip>}</li>; })}</ul>}
    {edit && <Builder x={edit} onClose={() => setEdit(null)} />}</section>;
}

const newQ = () => ({ id: uid(), q: '', type: 'choice', req: true, options: [{ id: uid(), label: '' }, { id: uid(), label: '' }] });
function Builder({ x, onClose }) {
  const S = useS(), [saved] = useWatch(x.id ? [[`${S.path}/keys`]] : []), key0 = saved?.find(k => k.id === x.id)?.a;
  if (x.id && !saved) return null;
  return <Editor x={x} key0={key0 || {}} onClose={onClose} />;
}
function Editor({ x, key0, onClose }) {
  const S = useS(), [d, set] = useState(() => ({ title: '', about: '', kind: 'feedback', repeat: 'once', date: '', until: '', who: ['*'], reveal: true, questions: [newQ()], ...structuredClone(x) })), [key, setKey] = useState(() => structuredClone(key0));
  const up = y => set({ ...d, ...y }), qs = f => { const q = structuredClone(d.questions); f(q); up({ questions: q }); }, quiz = d.kind === 'quiz';
  const save = e => { e.preventDefault(); if (!d.who.length) return toast('Choose who gets it'); if (!d.questions.length) return toast('Add at least one question');
    const questions = d.questions.map(q => ({ id: q.id, q: q.q.trim(), type: q.type, req: q.req, options: ['choice', 'multi'].includes(q.type) ? q.options.filter(o => o.label.trim()) : [] }));
    const thin = questions.find(q => ['choice', 'multi'].includes(q.type) && q.options.length < 2); if (thin) return toast(`“${thin.q}” needs at least two options`);
    const a = quiz ? Object.fromEntries(questions.filter(q => marked(q, key)).map(q => [q.id, q.type === 'multi' ? key[q.id].filter(i => q.options.some(o => o.id === i)) : key[q.id]])) : {};
    const open = quiz && questions.find(q => ['choice', 'multi'].includes(q.type) && (!a[q.id]?.length || (q.type === 'choice' && !q.options.some(o => o.id === a[q.id])))); if (open) return toast(`Mark the right answer for “${open.q}”`);
    const id = x.id || uid(); write(['set', `${S.path}/forms/${id}`, { title: d.title.trim(), about: d.about.trim(), kind: d.kind, repeat: d.repeat, date: d.date, until: d.until, who: d.who, reveal: quiz && d.repeat === 'once' && d.reveal, questions, open: x.open ?? true, by: S.me, n: x.n || Date.now() }], ['set', `${S.path}/keys/${id}`, { a }]);
    onClose(); if (!x.id) { location.hash = '#/forms/' + id; toast('Form sent. People see it on their home page and under the bell.'); } };
  return <Dialog title={x.id ? 'Edit form' : 'New form'} wide onClose={onClose}><form class="stack" onSubmit={save}>
    <Seg label="Kind" value={d.kind} onPick={kind => up({ kind })} options={[['feedback', 'Feedback'], ['quiz', 'Quiz with right answers']]} />
    <Field label="Title"><input class="in" required maxLength="100" value={d.title} onInput={e => up({ title: e.currentTarget.value })} /></Field><Field label="Introduction (optional)"><textarea class="in" rows="2" value={d.about} onInput={e => up({ about: e.currentTarget.value })} /></Field>
    <RepeatFields x={d} up={up} />{d.repeat !== 'once' && <Field label="Stop after (optional)"><input class="in" type="date" min={d.date} value={d.until} onInput={e => up({ until: e.currentTarget.value })} /></Field>}
    <People people={S.people.filter(p => !p.mgr)} value={d.who} onChange={who => up({ who })} legend="Who gets it" />
    {quiz && d.repeat === 'once' && <Check checked={d.reveal} onChange={reveal => up({ reveal })}>Show people their score and the right answers after they submit</Check>}
    {quiz && d.repeat !== 'once' && <p class="muted sm">Answers to a repeating quiz stay hidden, because the same questions come back. You see everyone’s score.</p>}
    {d.questions.map((q, i) => <div class="fe" key={q.id}><div class="line"><input class="in" required aria-label={`Question ${i + 1}`} placeholder={`Question ${i + 1}`} maxLength="300" value={q.q} onInput={e => { const v = e.currentTarget.value; qs(a => { a[i].q = v; }); }} />
      <select class="in" aria-label="Answer type" value={q.type} onChange={e => { const v = e.currentTarget.value; qs(a => { a[i].type = v; }); setKey({ ...key, [q.id]: v === 'multi' ? [] : '' }); }}>{Object.entries(Q).map(([k, v]) => <option value={k}>{v}</option>)}</select>
      <div class="row tight"><Btn bare icon="up" label="Move up" disabled={!i} onClick={() => qs(a => a.splice(i - 1, 0, ...a.splice(i, 1)))} /><Btn bare icon="down" label="Move down" disabled={i === d.questions.length - 1} onClick={() => qs(a => a.splice(i + 1, 0, ...a.splice(i, 1)))} /><Btn bare icon="trash" label="Delete question" onClick={() => qs(a => a.splice(i, 1))} /></div></div>
      {['choice', 'multi'].includes(q.type) && <div class="opts">{q.options.map((o, j) => <div key={o.id}>{quiz ? <input type={q.type === 'multi' ? 'checkbox' : 'radio'} name={'k' + q.id} aria-label={`Option ${j + 1} is right`} checked={q.type === 'multi' ? !!key[q.id]?.includes?.(o.id) : key[q.id] === o.id} onChange={e => setKey({ ...key, [q.id]: q.type === 'multi' ? (e.currentTarget.checked ? [...(key[q.id] || []), o.id] : key[q.id].filter(k => k !== o.id)) : o.id })} /> : <span />}<input class="in" aria-label={`Option ${j + 1}`} placeholder={`Option ${j + 1}`} value={o.label} onInput={e => { const v = e.currentTarget.value; qs(a => { a[i].options[j].label = v; }); }} /><Btn bare icon="x" label={`Delete option ${j + 1}`} onClick={() => qs(a => a[i].options.splice(j, 1))} /></div>)}
        <div><span /><Btn icon="plus" onClick={() => qs(a => a[i].options.push({ id: uid(), label: '' }))}>Add option</Btn></div>{quiz && <p class="muted sm">Mark the right {q.type === 'multi' ? 'answers' : 'answer'} on the left.</p>}</div>}
      {quiz && q.type === 'short' && <Field label="Right answer (capitals do not matter; leave empty to read it yourself)"><input class="in" value={key[q.id] || ''} onInput={e => setKey({ ...key, [q.id]: e.currentTarget.value })} /></Field>}
      <Check checked={q.req} onChange={v => qs(a => { a[i].req = v; })}>Must be answered</Check></div>)}
    <div class="row"><Btn icon="plus" onClick={() => up({ questions: [...d.questions, newQ()] })}>Add question</Btn><button class="btn go push">{x.id ? 'Save form' : 'Send form'}</button></div></form></Dialog>;
}

const said = (q, v) => (q.type === 'choice' ? q.options.find(o => o.id === v)?.label || '' : q.type === 'multi' ? q.options.filter(o => v?.includes(o.id)).map(o => o.label).join(', ') : q.type === 'rating' ? (v ? `${v} of 5` : '') : v || '');
function Answer({ f }) {
  const S = useS(), [a, setA] = useState({}), [busy, setBusy] = useState(false), mine = f.marks.find(m => m.by === S.me), show = f.kind === 'quiz' && f.reveal && !!mine;
  const put = (q, v) => setA({ ...a, [q.id]: v });
  const send = async e => { e.preventDefault(); const at = { currentTarget: e.submitter || e.currentTarget }, miss = f.questions.find(q => q.req && !(Array.isArray(a[q.id]) ? a[q.id].length : String(a[q.id] ?? '').trim())); if (miss) return toast(`Please answer “${miss.q}”`);
    setBusy(true); cheer(at); if (await write(['set', `${S.path}/responses/${f.id}_${S.me}_${f.turn.period}`, { form: f.id, by: S.me, period: f.turn.period, a, at: Date.now() }])) toast('Your answers were sent'); setBusy(false); };
  return <section class="narrow stack"><a class="lnk" href="#/forms">All forms</a><div><h1>{f.title}</h1><p class="muted">{f.turn ? dueText(f) : 'Not due now'}{f.repeat !== 'once' && f.turn && `, ${ptext(f, f.turn.period)}`}</p></div>{f.about && <p class="pre">{f.about}</p>}
    {mine ? <>{show ? <Marked f={f} a={mine.a} /> : <><p class="good">You answered on {stamp(mine.at)}.</p>{f.questions.map(q => <div class="card"><h3>{q.q}</h3><p class="pre">{said(q, mine.a[q.id]) || 'No answer'}</p></div>)}</>}</>
      : !f.turn ? <p>This form opens again on its next date.</p>
        : <form class="stack" onSubmit={send}><p class="sm muted">Your manager sees your name with your answers. You cannot change them after sending.</p>{f.questions.map((q, i) => <fieldset class="card q"><legend>{i + 1}. {q.q}{!q.req && <span class="muted"> (optional)</span>}</legend>
          {q.type === 'choice' && q.options.map(o => <label class="chk"><input type="radio" name={q.id} checked={a[q.id] === o.id} onChange={() => put(q, o.id)} /><span>{o.label}</span></label>)}
          {q.type === 'multi' && q.options.map(o => <Check checked={a[q.id]?.includes(o.id)} onChange={v => put(q, v ? [...(a[q.id] || []), o.id] : a[q.id].filter(x => x !== o.id))}>{o.label}</Check>)}
          {q.type === 'rating' && <div class="row">{[1, 2, 3, 4, 5].map(n => <label class="chk"><input type="radio" name={q.id} checked={a[q.id] === n} onChange={() => put(q, n)} /><span>{n}</span></label>)}</div>}
          {q.type === 'short' && <input class="in" aria-label={q.q} maxLength="300" value={a[q.id] || ''} onInput={e => put(q, e.currentTarget.value)} />}{q.type === 'long' && <textarea class="in" rows="4" aria-label={q.q} maxLength="5000" value={a[q.id] || ''} onInput={e => put(q, e.currentTarget.value)} />}</fieldset>)}
          <div class="row end"><button class="btn go" disabled={busy}>{busy ? 'Sending' : 'Send answers'}</button></div></form>}</section>;
}
/* the key opens to a person only once their answers are in, so it is asked for then */
function Marked({ f, a }) {
  const S = useS(), [k, setK] = useState(null); useEffect(() => { readKey(S, f.id).then(k => setK(k || false)); }, [f.id]);
  if (k === false) return <p class="good">Your answers were sent. Your score could not load, so reload the page to see it.</p>;
  if (!k) return <Loading />; const s = score(f, k, a);
  return <><p class="good">You got {s.right} of {s.of} right.</p>{f.questions.map(q => { const m = marked(q, k), ok = m && isRight(q, k, a[q.id]); return <div class="card"><div class="row"><h3>{q.q}</h3>{m && <span class="push"><Chip c="grey">{ok ? 'Right' : 'Not right'}</Chip></span>}</div><p class="pre">{said(q, a[q.id]) || 'No answer'}</p>{m && !ok && <p class="sm">Right answer: {said(q, k[q.id])}</p>}</div>; })}</>;
}

function Results({ f, onEdit, edit, close }) {
  const S = useS(), [all, keys] = useWatch([[`${S.path}/responses`, ['form', '==', f.id]], [`${S.path}/keys`]]), [per, setPer] = useState(''), [one, setOne] = useState(null);
  if (!all || !keys) return <Loading />;
  const key = keys.find(k => k.id === f.id)?.a || {}, quiz = f.kind === 'quiz', ps = [...new Set([f.turn?.period, ...all.map(r => r.period)].filter(Boolean))].sort().reverse(), p = per || ps[0], rs = all.filter(r => r.period === p).sort((a, b) => a.at - b.at), due = S.people.filter(x => !x.mgr && isFor(f, x.email)), miss = due.filter(x => !rs.some(r => r.by === x.email));
  const remind = () => { write(...miss.map(m => alertOp(S, m.email, `Reminder: please answer ${f.title}`, `#/forms/${f.id}`))); toast(`Reminder sent to ${plural(miss.length, 'person', 'people')}`); };
  const del = async () => { if (!await ask(`Delete ${f.title}?`, `This deletes the form and ${plural(all.length, 'response')}. It cannot be undone.`, 'Delete form')) return; location.hash = '#/forms'; for (let i = 0; i < all.length; i += 400) await write(...all.slice(i, i + 400).map(r => ['del', `${S.path}/responses/${r.id}`])); write(['del', `${S.path}/forms/${f.id}`], ['del', `${S.path}/keys/${f.id}`]); };
  const avg = quiz && rs.length ? rs.reduce((n, r) => n + score(f, key, r.a).right, 0) / rs.length : 0;
  return <section class="stack"><a class="lnk" href="#/forms">All forms</a><div class="head"><div><h1>{f.title}</h1><p class="muted">{quiz ? 'Quiz' : 'Feedback'}, {REPEATS[f.repeat].toLowerCase().split(',')[0]}{f.open ? '' : ', closed'}</p></div>
      <div class="row push">{ps.length > 1 && <select class="in auto" aria-label="Which round" value={p} onChange={e => setPer(e.currentTarget.value)}>{ps.map(x => <option value={x}>{ptext(f, x)}</option>)}</select>}<Btn onClick={() => write(['update', `${S.path}/forms/${f.id}`, { open: !f.open }])}>{f.open ? 'Close form' : 'Open again'}</Btn>{all.length ? null : <Btn onClick={onEdit}>Edit</Btn>}<Btn bad icon="trash" label="Delete form" onClick={del} /></div></div>
    <div class="row"><p><b class="num">{rs.length}</b> of <b class="num">{due.length}</b> answered{quiz && rs.length > 0 && <>, average <b class="num">{Math.round(avg * 10) / 10}</b> of {score(f, key, {}).of} right</>}</p></div>
    {miss.length > 0 && p === f.turn?.period && f.open && <div class="notice"><span>Waiting for {miss.map(m => m.name).join(', ')}</span><Btn onClick={remind}>Send reminder</Btn></div>}
    {!rs.length ? <Empty title="No responses yet">They appear here as soon as someone answers.</Empty> : <div class="cols"><section class="stack"><h2>By question</h2>{f.questions.map(q => <Tally q={q} rs={rs} k={quiz ? key[q.id] : null} name={S.name} />)}</section>
      <section class="stack"><h2>By person</h2><div class="card flush"><ul class="list in-card">{rs.map(r => <li><span class="gap" /><div><button class="lnk" onClick={() => setOne(r)}>{S.name(r.by)}</button><div class="det"><span>{stamp(r.at)}</span></div></div>{quiz && <b class="num">{score(f, key, r.a).right} of {score(f, key, r.a).of}</b>}</li>)}</ul></div></section></div>}
    {one && <Dialog title={S.name(one.by)} onClose={() => setOne(null)}>{f.questions.map(q => { const m = quiz && marked(q, key), ok = m && isRight(q, key, one.a[q.id]); return <div class="stack tightly"><div class="row"><h3>{q.q}</h3>{m && <span class="push"><Chip c="grey">{ok ? 'Right' : 'Not right'}</Chip></span>}</div><p class="pre">{said(q, one.a[q.id]) || 'No answer'}</p></div>; })}</Dialog>}
    {edit && <Builder x={edit} onClose={close} />}</section>;
}
function Tally({ q, rs, k, name }) {
  const vs = rs.map(r => [r.by, r.a[q.id]]).filter(([, v]) => v !== undefined && v !== '' && v?.length !== 0);
  const bars = q.type === 'rating' ? [1, 2, 3, 4, 5].map(n => [n, String(n), vs.filter(([, v]) => v === n).length]) : q.options.map(o => [o.id, o.label, vs.filter(([, v]) => (Array.isArray(v) ? v.includes(o.id) : v === o.id)).length]);
  return <div class="card"><div class="row"><h3>{q.q}</h3>{q.type === 'rating' && vs.length > 0 && <span class="push num">Average {Math.round(vs.reduce((n, [, v]) => n + v, 0) / vs.length * 10) / 10}</span>}</div>
    {q.type === 'short' || q.type === 'long' ? <ul class="said">{vs.map(([b, v]) => <li><b>{name(b)}</b><p class="pre">{v}</p></li>)}{!vs.length && <li class="muted">No answers</li>}</ul>
      : <ul class="bars">{bars.map(([id, l, n]) => { const right = k && (Array.isArray(k) ? k.includes(id) : k === id); return <li><span class="bl">{l}{right && <span class="muted sm"> (right)</span>}</span><span class="bt"><i class={k && !right ? '' : 's0'} style={{ transform: `scaleX(${n / Math.max(1, rs.length)})` }} /></span><b class="num">{n}</b></li>; })}</ul>}</div>;
}
