import { useState } from 'preact/hooks';
import { useS, write } from './store.js';
import { cleanEmail, plural } from './lib.js';
import { BUILTIN } from './app.jsx';
import { Avatar, Btn, Check, Empty, Field, Seg, ask, copy, toast } from './ui.jsx';

export function Team() {
  const S = useS(), link = location.href.split('#')[0], members = S.people.filter(p => !p.mgr), [many, setMany] = useState('');
  const invite = p => `Hi ${p.name}, I have set up our team dashboard on MaiBoard. Create an account at ${link} using this email address: ${p.email}. Your tabs will be there as soon as you do.`;
  const add = async (name, raw) => { const email = cleanEmail(raw); if (!email || !name.trim()) return `${raw || name} is not a full name and email`;
    if (S.people.some(p => p.email === email)) return `${email} is already in the team`;
    return await write(['set', `members/${email}`, { team: S.uid, email, name: name.trim(), n: Date.now(), joined: 0 }]) ? '' : `${email} could not be added. They may already be in another team.`; };
  const one = async e => { e.preventDefault(); const f = e.currentTarget, x = f.elements, bad = await add(x.pname.value, x.email.value); if (bad) return toast(bad); f.reset(); x.pname.focus(); toast('Added. Send them the invite message next.'); };
  const bulk = async () => { const lines = many.split('\n').filter(l => l.trim()), bad = []; for (const l of lines) { const m = l.match(/[^\s,;<>\t]+@[^\s,;<>\t]+/), r = m ? await add(l.replace(m[0], '').replace(/[,;<>\t]+/g, ' ').trim() || m[0].split('@')[0], m[0]) : `“${l.trim()}” has no email`; if (r) bad.push([l, r]); } setMany(bad.map(b => b[0]).join('\n')); toast(`${plural(lines.length - bad.length, 'person', 'people')} added${bad.length ? `. ${bad[0][1]}` : ''}`); };
  const set = x => write(['update', S.path, x]);
  return <section class="stack"><div class="head"><div><h1>Team and layout</h1><p class="muted">{plural(members.length, 'person', 'people')} besides you</p></div></div>
    <div class="cols"><section class="stack"><h2>People</h2>
      <form class="card addp" onSubmit={one}><Field label="Name"><input class="in" name="pname" required maxLength="60" /></Field><Field label="Email"><input class="in" name="email" type="email" required /></Field><button class="btn go">Add</button></form>
      <details><summary>Add several at once</summary><div class="stack"><textarea class="in" rows="4" aria-label="One person per line, name then email" placeholder={'One person per line: name, email'} value={many} onInput={e => setMany(e.currentTarget.value)} /><div><Btn disabled={!many.trim()} onClick={bulk}>Add all</Btn></div></div></details>
      {!members.length ? <Empty title="Nobody yet">Add a name and email above. They sign up with the same email and land on your dashboard.</Empty>
        : <ul class="list">{members.map(p => <li key={p.email}><Avatar name={p.name} /><div><b>{p.name}</b><div class="det"><span>{p.email}</span><span>{p.joined ? 'Signed up' : 'Not signed up yet'}</span></div></div><div class="row">{!p.joined && <><Btn icon="copy" onClick={() => copy(invite(p), 'Invite copied. Paste it into a chat or email.')}>Copy invite</Btn><a class="btn" href={`mailto:${encodeURIComponent(p.email)}?subject=${encodeURIComponent('Our team dashboard')}&body=${encodeURIComponent(invite(p))}`}>Email</a></>}
          <Btn bare bad icon="trash" label={`Remove ${p.name}`} onClick={async () => { if (await ask(`Remove ${p.name}?`, 'They lose access straight away. Their rows stay in your tables.', 'Remove')) write(['del', `members/${p.email}`]); }} /></div></li>)}</ul>}</section>
      <section class="stack"><h2>Layout for everyone</h2><div class="card stack"><form onSubmit={e => { e.preventDefault(); set({ name: e.currentTarget.elements.t.value.trim() || S.team.name }); toast('Team name saved'); }}><div class="line2"><Field label="Team name"><input class="in" name="t" maxLength="60" value={S.team.name} /></Field><button class="btn">Save</button></div></form>
        <div class="field"><span>Menu position</span><Seg label="Menu position" value={S.team.nav} onPick={nav => set({ nav })} options={[['top', 'Top bar'], ['side', 'Side bar']]} /></div>
        <fieldset class="who col"><legend>Built-in tabs to show</legend>{BUILTIN.filter(([k]) => k !== 'home').map(([k, l]) => <Check checked={!S.team.hide.includes(k)} onChange={v => set({ hide: v ? S.team.hide.filter(x => x !== k) : [...S.team.hide, k] })}>{l}</Check>)}</fieldset>
        <p class="muted sm">Your own tabs are made with New tab. Open one and choose Edit layout to design it.</p></div></section></div></section>;
}
