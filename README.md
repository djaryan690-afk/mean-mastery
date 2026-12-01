# MEAN MASTERY — Arithmetic Mean Learning & Assessment PWA

A complete, production-ready, mobile-first Progressive Web Application (PWA) built for college students to learn **Arithmetic Mean** and attempt a randomized 30-question examination — powered by React + TypeScript + Tailwind CSS + Framer Motion + Recharts on the frontend and a self-contained **Node.js + Express + SQLite (`node:sqlite`)** backend with **Google Sheets API** automation.

**Zero Supabase or external database setup required:** Running `npm run dev` starts both the REST API backend and the Vite frontend immediately, automatically initializing the SQLite database, seeding all 90 verified questions, and enabling **multi-teacher access** out of the box.

---

## Multi-Teacher Access

Any teacher can access the shared Teacher Dashboard — not just one account:
- **Default Head Instructor Account (auto-seeded on first start):**
  - Email: `teacher@meanmastery.edu`
  - Password: `Teacher@123`
- **Self-Join for Any Fellow Teacher:** On the Login screen, click the **Teacher Access** tab and register with the Faculty Invite Code (default: `MEAN-TEACHER-2026`, configurable in Teacher Dashboard → Quiz Settings or `TEACHER_INVITE_CODE`).
- **Direct Invite:** Any logged-in teacher can also click **Add Teacher** in the Teacher Dashboard to create accounts for colleagues.
- **Student Security:** Unrestricted public student registration remains disabled. Only teachers can create student accounts.

---

## 1. Run Locally (One Command)

```powershell
cd C:\Users\Aryan\.gemini\antigravity\scratch\mean-mastery
npm install
npm run dev
```

Open `http://localhost:5173`:
- The frontend runs on `http://localhost:5173`.
- The Express + SQLite API runs on `http://localhost:3001` (proxied seamlessly via `/api`).
- The SQLite database is stored locally at `data/mean-mastery.db`.

---

## 2. Google Sheets API Automation (Optional External Sync)

1. In [Google Cloud Console](https://console.cloud.google.com/), enable the **Google Sheets API**, create a **Service Account**, and download its JSON key.
2. Create a Google Spreadsheet named **`MEAN MASTERY — STUDENT RESULTS`** with a worksheet tab named **`Attempts`**.
3. Share the spreadsheet with the Service Account's `client_email` (**Editor** access).
4. Copy `.env.example` to `.env.local` and set:
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `GOOGLE_PRIVATE_KEY`
   - `GOOGLE_SPREADSHEET_ID`
   - `GOOGLE_SHEET_NAME=Attempts`

---

## 3. Production Build & Run

```powershell
npm run build
$env:NODE_ENV="production"
npm start
```

Express serves both `/api/*` and the built `dist/` PWA static bundle on port `3001` (or `PORT`).

---

## 4. Verification & Tests

```powershell
npm test       # Runs Vitest suite (90-question bank validation + full end-to-end API tests with 5 students & 2 teachers)
npm run lint   # Runs oxlint
npm run build  # TypeScript check + Vite production bundle + PWA manifest & service worker generation
```
