# MaiBoard

A team dashboard the manager designs: tabs with tables, boards, charts, targets, a team calendar, recurring tasks, forms and quizzes, and weekly reports.

Live: https://kedarisettisatwik.github.io/maiBoard/

## Set up Firebase once

1. [Firebase console](https://console.firebase.google.com) > your project > **Authentication** > Get started > Sign-in method > turn on **Email/Password**.
2. **Firestore Database** > Create database > production mode.
3. **Firestore Database** > **Rules** > replace everything with [`firestore.rules`](firestore.rules) > **Publish**. Do this again whenever that file changes.

## Work on it

```
npm install
cp .env.example .env    # then fill in the values from your Firebase config
npm run dev             # http://localhost:5173
npm test                # shared logic and the security rules
npm run deploy          # builds and publishes to GitHub Pages
```

`npx vite --mode fake` runs the whole app without Firebase, keeping data in the browser and enforcing the same rules file.

`.env` stays out of git. Its values still end up in the published site, as they do for every Firebase web app: they name the project and do not grant access. `firestore.rules` is what protects the data.

## Where things are

| File | Holds |
| --- | --- |
| `firestore.rules` | Who can read and change what |
| `src/lib.js` | Dates, field types, repeats, targets, reports (no Firebase, tested) |
| `src/store.js` | Live queries and writes |
| `src/app.jsx` | Login state, navigation, notifications |
| `src/tab.jsx`, `src/table.jsx` | Tab designer, charts, tables, boards, comments, history |
| `src/work.jsx`, `src/calendar.jsx`, `src/forms.jsx`, `src/report.jsx`, `src/team.jsx` | The built-in tabs |

## Known limits

- Emails are not confirmed at sign-up. Whoever first creates an account with an invited email gets that person's access, so invite people and have them sign up soon after. `firestore.rules` says how to require confirmation again.
- No server: people get alerts inside MaiBoard, and on the desktop while it is open in a browser tab. It sends no email or phone alerts.
- Changing someone's email means removing them and adding the new address.
