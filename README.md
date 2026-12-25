# Progress-tracker-

CBSE Class 12 Board Exam Study Tracker PWA (23 Dec 2026 – 31 Mar 2027).

## Features
- **Exact 99-day schedule** across all 4 phases (Physics, Chemistry, Maths, English, IP) with March date ranges expanded into individual days.
- **Today tab**: Exam countdown bubbles, dark hero progress ring, date navigation & picker, checklist, and Backlog of unfinished past tasks.
- **Papers tab**: Subject filter (Physics, Maths, Chemistry), timestamp-accurate 3-hour countdown / stopwatch timer, autosaved finish draft, edit/delete history, and inline SVG score trend chart.
- **Mistakes tab**: One-tap segmented control, autosaved draft form, chapter/topic/wrong/correct/date/Revised tick, search, and filters.
- **Liquid Glass UI & PWA**: Light/dark mode, safe-area insets for iPhone & iPad, 44px+ touch targets, offline app-shell service worker, and Firebase Auth (Google Sign-In) + Firestore offline persistence.

## Setup
1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` and fill in your Firebase Web App config.
3. Build: `npm run build`
4. Deploy: Netlify (`netlify.toml` + `public/_redirects`) or Firebase Hosting (`firebase.json`).
