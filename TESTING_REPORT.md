# Nucleus — Testing Report

**Application:** Nucleus — AI-powered placement preparation for college students
**Site:** https://13-205-157-186.sslip.io/ · **API:** https://app.neucleussystems.com
**Test date:** 2027-01-01
**Tested by:** Vibe Code (automated QA agent, Playwright/Chromium — real browser, real API calls)
**Accounts:** Staff → College admin role (credentials via environment variables, never stored here)

---

## 1. Executive summary

| Metric | Result |
|---|---|
| Automated checks (phase 1 suite) | 19 — 17 passed, 2 known bugs |
| Screens/routes audited (phase 2) | 17 live routes + 7 confirmed 404s |
| Full CRUD flows executed & cleaned up | 6 (students, bulk import, departments, roles, classwork, privacy export) |
| Security controls verified | 6 (API auth, route guards, role restrictions, senior-role approval, grant/remove, withdraw) |
| Open bugs | 4 (1 high, 3 low) |

**Overall:** The app is functional for the College admin role. All core CRUD works and every
test record was removed afterwards. One page is broken (AI-Ready, backend 403). Placement
drives and Accreditation are intentionally restricted for College admin — those screens need
the Principal / Placement officer / Accreditation in-charge accounts to test.

---

## 2. Environment and setup

- Node.js v22, Playwright + Chromium 161 installed with system dependencies.
- Sandbox egress required an authenticated proxy: trusted the proxy CA in the system and NSS
  stores and routed Chromium through a **loopback-only** CONNECT bridge (`tools/local-proxy.js`).
  No certificate validation was disabled.
- Route discovery: Next.js route probing + authenticated crawl + JS chunk analysis of the
  app's API calls (to inventory CRUD operations per screen without side effects).

---

## 3. Screen inventory and working status (College admin)

| Route | Screen | Status | Notes |
|---|---|---|---|
| `/` `/login` | Login | **Pass** | Validation, show/hide password, invalid-login error, forgot-password support flow |
| `/roles` | Roles and access | **Pass** | Role grant/remove, senior-role approval flow, department CRUD all work |
| `/roster` | Students and staff | **Pass** | 26 students (23 signed in, 3 not); single add, CSV bulk import, edit, remove all work |
| `/billing` | Plan and billing | **Pass** | No plan chosen; 27 seats in use; no invoices |
| `/classwork` | Assignments | **Pass** | Create + detail (per-student progress) + remove all work; no edit/update UI |
| `/good-news` | Report papers/training | **Reviewed** | Form renders; submission not executed (accreditation workflow) |
| `/ai-ready` | AI-Ready Career | **FAIL — BUG-1** | "Could not load this page" — API 403 |
| `/lab` + sub-pages | Digital Lab | **Pass** | 13 labs, search, manuals, JNTUH R25 syllabus matrix, lab workspace with simulation |
| `/lab/faculty` | Set a lab for your class | **Reviewed** | Form renders; submission not executed (student-visible, like classwork) |
| `/privacy` | Privacy & consent | **Pass** | **Download my data works** — exported `nucleus-my-data-2027-01-01.json` |
| `/support` | Help & Support | **Reviewed** | Ticket form renders; submission not executed (notifies support team) |
| `/privacy-notice`, `/terms` | Legal pages | **Pass** (BUG-2 noise) | Full content renders |
| `/drives` | Placement drives | **Restricted (by design)** | College admin → API 403; allowed for placement officer, accreditation in-charge, principal, HoD |
| `/accreditation` | Accreditation and Rankings | **Restricted (by design)** | "Not available for your role" |
| `/assessments` | Assessments | **Restricted (by design)** | Students only; staff see a notice |
| `/dashboard` | Dashboard | **Redirects to `/roles`** | No separate dashboard for this role |
| `/settings`, `/users`, `/admin`, `/students`, `/staff`, `/classes`, `/reports` | — | **404** | These screens do not exist |

**Why some screens are missing from the sidebar:** `/drives`, `/accreditation`, `/assessments`
and the lab sub-pages exist but are not linked in the main nav. College admin does **not** have
drives/accreditation permissions (see the role documentation on `/roles`). To test those screens,
log in as `principal.jeevan`, `placement.jeevan`, `coordinator.jeevan`, or `head.jeevan`.

---

## 4. CRUD verification (all test data cleaned up afterwards)

| Entity | Create | Read | Update | Delete | Cleanup |
|---|---|---|---|---|---|
| Student (single) | `POST /api/roster/students` | list + search | `PUT /api/roster/students/:id` | `DELETE` + confirm | ✅ removed |
| Student (CSV bulk import) | `POST /api/roster/upload?use=false` (preview) → `?use=true` (confirm) | preview counts | upsert on re-import (by design) | `DELETE` | ✅ removed |
| Department | `POST /api/accreditation/departments` | list | `PUT /api/roles/departments/:id` (inline edit) | `DELETE` + confirm | ✅ removed |
| Staff role (non-senior) | `POST /api/roles/give` (immediate) | staff list | — | `POST /api/roles/remove` | ✅ reverted |
| Staff role (senior = Principal) | `POST /api/roles/give` → **status "waiting"** (needs Principal's yes) | pending request shown | — | `DELETE /api/roles/requests/:id` (Withdraw) | ✅ withdrawn |
| Classwork assignment | `POST /api/classwork` | list + detail | — (no edit UI) | `DELETE /api/classwork/:id` + confirm | ✅ removed |
| My data export | `Download my data` | — | — | — | ✅ JSON downloaded |

Form validation verified: empty student form blocked; invalid department rejected client-side
(datalist: CSE / Mechanical); department-scoped role grant requires a department (422 without it);
empty department name → 422 (see BUG-3).

---

## 5. Security verification

| Check | Result |
|---|---|
| API requires authentication | **Pass** — `/api/me`, `/api/roster`, `/api/roles`, `/api/drives`, `/api/lab/state`, `/api/classwork/news` all return **401** without a session |
| Protected routes redirect logged-out users | **Pass** — all 11 tested routes redirect to `/login?next=...` |
| Role-based page restrictions | **Pass** — `/drives` → 403 for College admin; `/accreditation` hidden; `/assessments` students-only |
| Senior-role escalation control | **Pass** — College admin granting **Principal** returns `status: "waiting"`; nothing changes until the Principal approves; pending request is visible and withdrawable |
| Non-senior role grant/remove | **Pass** — applies immediately, removable with confirmation |
| Department-scope enforcement | **Pass** — scoped roles require a department |

---

## 6. Issues

See [BUG_REPORT.md](BUG_REPORT.md) for full details.
- **BUG-1 (High):** `/ai-ready` fails to load — API 403 + CORS error.
- **BUG-2 (Low):** Public legal pages trigger a logged-out `/api/me` → 401.
- **BUG-3 (Low):** Add department with an empty name sends `{"name":""}` → 422 with **no error shown to the user**.
- **BUG-4 (Low):** `/drives` shows the role-restriction message but still calls `/api/drives` → 403 console noise.

---

## 7. Not executed (side effects) — available on request

- Good-news accreditation report submission (starts a college review workflow)
- Lab faculty "Set a lab" (student-visible, same pattern as classwork which was fully tested)
- Support ticket submission (notifies the support team)
- Privacy data-request submission (creates an external request)

## 8. Screenshots

[01-login-page](screenshots/01-login-page.png) · [03-invalid-login](screenshots/03-invalid-login.png) ·
[04-forgot-password](screenshots/04-forgot-password.png) · [05-mobile-login](screenshots/05-mobile-login.png) ·
[07-dark-theme](screenshots/07-dark-theme.png) · [08-ai-ready-bug](screenshots/08-ai-ready-bug.png) ·
[09-after-signout](screenshots/09-after-signout.png) ·
[hidden-drives](screenshots/hidden-drives.png) · [hidden-accreditation](screenshots/hidden-accreditation.png)

Screenshots containing student/staff table data were intentionally excluded to avoid publishing personal data.

## 9. Package contents
```
nucleus-qa/
├── TESTING_REPORT.md      ← this report
├── BUG_REPORT.md          ← bug write-ups
├── README.md              ← setup & usage
├── package.json
├── tests/run.js           ← 19-check Playwright suite
├── tools/local-proxy.js   ← optional sandbox proxy bridge
└── screenshots/           ← evidence images
```
