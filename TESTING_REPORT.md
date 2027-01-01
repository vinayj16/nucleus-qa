# Nucleus — Testing Report

**Application:** Nucleus — AI-powered placement preparation for college students
**Site:** https://13-205-157-186.sslip.io/ · **API:** https://app.neucleussystems.com
**Test date:** 2027-01-01
**Tested by:** Vibe Code (automated QA agent)
**Method:** Automated browser testing with Playwright/Chromium (real browser, real network calls)
**Account:** Staff admin test account (credentials passed via environment variables, never stored in this repo)

---

## 1. Executive summary

| Metric | Result |
|---|---|
| Automated checks run | 19 |
| Passed | 17 |
| Known bugs | 2 (1 high, 1 low) |
| Unexpected failures | 0 |
| Pages reviewed | 9 (login + 8 authenticated pages) |

**Overall status:** The application is largely functional. Login, roster, roles, billing,
classwork, good-news, lab, and privacy pages all render and behave correctly. One page
(AI-Ready Career) is broken due to a backend 403, and one low-severity console issue exists
on public legal pages.

---

## 2. Environment and setup performed

- Verified Node.js v22 and npm tooling; GitHub CLI authenticated for delivery.
- Installed **Playwright** and **Chromium 161** (`npx playwright install chromium --with-deps`).
- Site verified reachable (HTTP 200 via curl) before browser testing.
- Configured browser network access for the sandbox: trusted the sandbox proxy CA in the
  system and NSS stores, and routed Chromium through a **loopback-only** local CONNECT bridge
  (`tools/local-proxy.js`) that uses the sandbox's authenticated egress proxy. No certificate
  validation was disabled.
- Built exploratory scripts (page inspection, authenticated crawl of all routes, interaction
  tests) and consolidated them into the final suite `tests/run.js`.

---

## 3. Working status by area

| # | Area | Status | Details |
|---|---|---|---|
| 1 | Login page renders | **Pass** | Title "Nucleus", username/password fields, Show, Forgot password?, Log in, legal links all visible |
| 2 | Empty login validation | **Pass** | Both fields required; browser blocks submit; **no login POST is sent** |
| 3 | Show / Hide password | **Pass** | Toggle switches input type text ↔ password |
| 4 | Invalid login handling | **Pass** | Nonexistent user → error shown, stays on `/login`; no real account touched |
| 5 | Valid login | **Pass** | `POST /api/auth/login` 200 → redirect to `/roles` (redirect takes ~2–4 s) |
| 6 | Roles and access (`/roles`) | **Pass** | Staff list, departments, role checkboxes, Give role/Rename/Remove buttons render |
| 7 | Students and staff (`/roster`) | **Pass** | 26 students · 23 signed in · 3 not signed in · 0 no sign-in; search filter works; add-student form accepts input (form **not** submitted) |
| 8 | Plan and billing (`/billing`) | **Pass** | "No plan chosen yet", 27 seats in use, no invoices — renders correctly |
| 9 | Assignments (`/classwork`) | **Pass** | Assignment form renders (type, due date, department/section); "Nothing set yet" |
| 10 | Report papers/training (`/good-news`) | **Pass** | Both report options render |
| 11 | Digital Lab (`/lab`) | **Pass** | 7 lab cards render; lab search filters results |
| 12 | Privacy & consent (`/privacy`) | **Pass** | Page renders with Download my data / Send request (actions not executed) |
| 13 | AI-Ready Career (`/ai-ready`) | **FAIL — BUG-1** | "Could not load this page. Reload to try again." |
| 14 | Public legal pages | **Pass with BUG-2** | Terms of Use opens; logged-out `/api/me` 401 console noise |
| 15 | Forgot password flow | **Pass** | Opens support form (nothing submitted) |
| 16 | Mobile layout (390×844) | **Pass** | No horizontal overflow |
| 17 | Theme toggle | **Pass** | Light ↔ dark switches correctly |
| 18 | Sign out | **Pass** | Returns to login page |
| 19 | Uncaught browser errors | **Pass** | No page errors during the final suite run |

---

## 4. Issues

### BUG-1 — AI-Ready Career page fails to load (High)
- **URL:** `/ai-ready` (More → AI-Ready Career)
- **Steps:** Log in as staff → open AI-Ready Career.
- **Expected:** AI-Ready content loads.
- **Actual:** "Could not load this page. Reload to try again."
- **Evidence:**
  - `GET https://app.neucleussystems.com/api/ai-ready` → **403 Forbidden**
  - CORS block on `https://app.neucleussystems.com/api/classwork/news` (no `Access-Control-Allow-Origin`)
  - `net::ERR_FAILED` in console
- **Note:** The same `/api/classwork/news` endpoint returns 200 on other pages, so the failure
  is specific to the AI-Ready page's requests.
- **Screenshot:** [screenshots/08-ai-ready-bug.png](screenshots/08-ai-ready-bug.png)

### BUG-2 — Public legal pages trigger authenticated `/api/me` request (Low)
- **URL:** Login page → Terms of Use / Privacy Policy (logged out)
- **Expected:** Public pages load without authentication errors.
- **Actual:** Pages work, but console shows `GET /api/me` → **401 Unauthorized**.
- **Impact:** No functional breakage; unnecessary session request and noisy console.

### Observations (not bugs)
- Login redirect takes ~2–4 s.
- Billing counts 27 seats vs 26 students on the roster — the UI explains it counts sign-ins
  of students no longer on the list.

---

## 5. Screenshots

| File | Content |
|---|---|
| [01-login-page.png](screenshots/01-login-page.png) | Login page, desktop |
| [03-invalid-login.png](screenshots/03-invalid-login.png) | Invalid login error state |
| [04-forgot-password.png](screenshots/04-forgot-password.png) | Forgot-password support flow |
| [05-mobile-login.png](screenshots/05-mobile-login.png) | Mobile layout (390 px) |
| [07-dark-theme.png](screenshots/07-dark-theme.png) | Dark theme on Digital Lab |
| [08-ai-ready-bug.png](screenshots/08-ai-ready-bug.png) | **BUG-1 evidence** — AI-Ready error |
| [09-after-signout.png](screenshots/09-after-signout.png) | Login page after sign-out |

Screenshots containing student/staff table data were intentionally excluded to avoid
publishing personal data.

---

## 6. Not tested (requires your approval)

These operations **write data** to the live application and were deliberately not executed:
- Submitting the add-student form
- Give role / Rename / Remove (roles and departments)
- New password / Switch off (student accounts)
- Setting assignments or labs for a class
- Privacy data requests (Download my data / Send request)
- Support-ticket submission

Tell me to proceed and I will test them with clearly marked test data.

## 7. Recommended next steps
1. Fix the `/api/ai-ready` 403 and the missing CORS header on the AI-Ready news request (BUG-1).
2. Skip the `/api/me` session check on public pages (BUG-2).
3. Approve write-operation tests to complete CRUD coverage.
4. Re-run `npm test` after fixes — the suite tracks both bugs as `KNOWN BUG` checks.

## 8. Package contents
```
nucleus-qa/
├── TESTING_REPORT.md      ← this report
├── BUG_REPORT.md          ← concise bug write-up
├── README.md              ← setup & usage
├── package.json
├── tests/run.js           ← 19-check Playwright suite
├── tools/local-proxy.js   ← optional sandbox proxy bridge
└── screenshots/           ← evidence images
```
