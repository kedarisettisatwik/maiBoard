import { useEffect, useState } from 'preact/hooks';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, updateProfile } from 'firebase/auth';
import { auth } from './firebase.js';
import { signOutClean, write } from './store.js';
import { cleanEmail } from './lib.js';
import { Btn, Field } from './ui.jsx';

const MSG = {
  'auth/invalid-credential': 'That email and password do not match. Check them, or reset your password.',
  'auth/email-already-in-use': 'This email already has an account. Log in instead.',
  'auth/weak-password': 'Use a password of at least 6 characters.',
  'auth/password-does-not-meet-requirements': 'Use a longer password with a mix of letters and numbers.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/operation-not-allowed': 'Email login is not switched on yet. In the Firebase console, open Authentication, then Sign-in method, and turn on Email/Password.',
  'auth/configuration-not-found': 'Login is not set up yet. In the Firebase console, open Authentication, choose Get started and turn on Email/Password.',
};
const say = e => MSG[e.code] || `Something went wrong (${e.code || e.message}). Try again.`;

/* a week on the team timeline, the view the product is built around */
const DEMO = [['Asha', [['1 / 3', 'blue', 'Export fix'], ['4 / 6', 'green', 'Release check']]], ['Daniel', [['2 / 4', 'orange', 'Firewall review'], ['5 / 6', 'violet', 'One to one']]], ['Meera', [['1 / 2', 'teal', 'VPN call'], ['3 / 6', 'grey', 'On leave']]], ['Rohit', [['1 / 5', 'yellow', 'Customer onboarding']]]];
const Shot = () => <div class="shot" aria-hidden="true"><div class="shot-h"><span />{['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map(d => <span>{d}</span>)}</div>
  {DEMO.map(([n, bars]) => <div class="shot-r"><b>{n}</b><div>{bars.map(([at, c, t]) => <span data-c={c} style={{ gridColumn: at }}>{t}</span>)}</div></div>)}</div>;
export const Gate = ({ children }) => <div class="gate"><section class="gate-f"><p class="brand">MaiBoard</p>{children}</section><aside class="gate-s"><h2>Your team’s week, on one board you design</h2><Shot /></aside></div>;

export function Login() {
  const [mode, setMode] = useState('in'), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false);
  const go = m => { setMode(m); setErr(''); setOk(''); };
  const submit = async e => {
    e.preventDefault(); const f = e.currentTarget.elements, email = cleanEmail(f.email.value); setErr(''); setOk('');
    if (!email) return setErr('Enter a full email address, like name@company.com.');
    setBusy(true);
    try {
      if (mode === 'in') await signInWithEmailAndPassword(auth, email, f.password.value);
      else if (mode === 'reset') { await sendPasswordResetEmail(auth, email); setOk('If that email has an account, a reset link is on its way.'); }
      else { const { user } = await createUserWithEmailAndPassword(auth, email, f.password.value); await updateProfile(user, { displayName: f.name.value.trim() }); await sendEmailVerification(user); }
    } catch (x) { setErr(say(x)); }
    setBusy(false);
  };
  return <Gate><h1>{{ in: 'Log in', up: 'Create your account', reset: 'Reset your password' }[mode]}</h1>
    {mode === 'up' && <p class="muted">Joining a team? Use the email your manager added.</p>}
    <form class="stack" onSubmit={submit}>
      {mode === 'up' && <Field label="Your name"><input class="in" name="name" required maxLength="60" autocomplete="name" /></Field>}
      <Field label="Email"><input class="in" name="email" type="email" required autocomplete="email" /></Field>
      {mode !== 'reset' && <Field label="Password" hint={mode === 'up' ? 'At least 6 characters' : ''}><input class="in" name="password" type="password" required minLength={mode === 'up' ? 6 : undefined} autocomplete={mode === 'up' ? 'new-password' : 'current-password'} /></Field>}
      {err && <p class="err" role="alert">{err}</p>}{ok && <p class="good" role="status">{ok}</p>}
      <button class="btn go" disabled={busy}>{busy ? 'One moment' : { in: 'Log in', up: 'Create account', reset: 'Send reset link' }[mode]}</button>
    </form>
    <div class="row">{mode === 'in' ? <><button class="lnk" onClick={() => go('up')}>Create an account</button><button class="lnk push" onClick={() => go('reset')}>Forgot password</button></> : <button class="lnk" onClick={() => go('in')}>Back to log in</button>}</div></Gate>;
}

export function Verify({ user, onDone }) {
  const [msg, setMsg] = useState('');
  const check = async quiet => { try { await user.reload(); if (auth.currentUser.emailVerified) { await auth.currentUser.getIdToken(true); onDone(); } else if (!quiet) setMsg('Not confirmed yet. Open the link in the email first.'); } catch (e) { if (!quiet) setMsg(say(e)); } };
  useEffect(() => { const t = setInterval(() => document.visibilityState === 'visible' && check(true), 5000); return () => clearInterval(t); }, []);
  return <Gate><h1>Confirm your email</h1><p>We sent a link to <b>{user.email}</b>. Open it, then come back here. If it is missing, look in your spam folder.</p>
    {msg && <p role="status">{msg}</p>}
    <div class="row"><Btn go onClick={() => check(false)}>I have confirmed</Btn><Btn onClick={() => sendEmailVerification(user).then(() => setMsg('Sent again.'), e => setMsg(say(e)))}>Send it again</Btn></div>
    <div class="row"><button class="lnk" onClick={signOutClean}>Use another account</button></div></Gate>;
}

export function NewTeam({ user }) {
  const [busy, setBusy] = useState(false);
  const submit = async e => { e.preventDefault(); const f = e.currentTarget.elements; setBusy(true);
    await write(['set', `teams/${user.uid}`, { name: f.team.value.trim(), owner: user.email, ownerName: f.name.value.trim(), nav: 'top', hide: [], order: [], made: Date.now() }]); setBusy(false); };
  return <Gate><h1>Create your team</h1><p class="muted">You will be its manager, and add people next.</p>
    <form class="stack" onSubmit={submit}><Field label="Team name"><input class="in" name="team" required maxLength="60" /></Field><Field label="Your name"><input class="in" name="name" required maxLength="60" value={user.displayName || ''} /></Field><button class="btn go" disabled={busy}>Create team</button></form>
    <div class="rule"><p><b>Expected to join a team instead?</b> Ask your manager to add <b>{user.email}</b>. This page opens your dashboard as soon as they do.</p><button class="lnk" onClick={signOutClean}>Use another account</button></div></Gate>;
}
