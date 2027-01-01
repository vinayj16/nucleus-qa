# Nucleus QA — Bug Report

**Application:** Nucleus — AI-powered placement preparation for college students
**URL:** https://13-205-157-186.sslip.io/ (API: https://app.neucleussystems.com)
**Test date:** 2027-01-01
**Method:** Automated browser testing (Playwright/Chromium), staff → college admin account
**Suite result:** 17/19 checks passed in the base suite; 4 bugs below

---

## BUG-1 — AI-Ready Career page fails to load (High)

- **URL:** `/ai-ready` (More → AI-Ready Career)
- **Steps:** Log in → open AI-Ready Career.
- **Expected:** AI-Ready content loads.
- **Actual:** "Could not load this page. Reload to try again."
- **Evidence:** `GET /api/ai-ready` → **403 Forbidden**; CORS block on `/api/classwork/news`
  (no `Access-Control-Allow-Origin`); `net::ERR_FAILED` in console.
- **Note:** Reproduces for the College admin role too. All other authenticated pages return 200.
- **Screenshot:** [screenshots/08-ai-ready-bug.png](screenshots/08-ai-ready-bug.png)

## BUG-2 — Public legal pages trigger an authenticated `/api/me` request (Low)

- **URL:** Login page → Terms of Use / Privacy Policy (logged out)
- **Expected:** Public pages load without authentication errors.
- **Actual:** Pages work, but console shows `GET /api/me` → **401 Unauthorized**.
- **Impact:** No functional breakage; noisy console and an unnecessary session request.

## BUG-3 — Add department with empty name fails silently (Low)

- **URL:** `/roles` → Departments and the student list → Add department
- **Steps:** Click **Add department** without typing a department name.
- **Expected:** A validation message asking for a name; no request sent.
- **Actual:** The app sends `POST /api/accreditation/departments` with `{"name":""}` →
  **422 Unprocessable Entity**, and **no error is shown to the user** — the click appears to do nothing.
- **Impact:** Confusing UX; users may think the button is broken. Client-side required validation
  would prevent the request and explain the problem.

## BUG-4 — Restricted `/drives` page still calls the forbidden API (Low)

- **URL:** `/drives` while logged in as College admin
- **Expected:** The restriction message shows without any API call.
- **Actual:** The page correctly shows "Placement drives are for the placement officer, the
  accreditation in-charge, the principal and heads of department", **but still fires
  `GET /api/drives` → 403** and logs a console error.
- **Impact:** Access is correctly denied (security control works); this is console noise only.
- **Screenshot:** [screenshots/hidden-drives.png](screenshots/hidden-drives.png)

---

## Verified security controls (no bugs found)

- All tested API endpoints return **401** without a session.
- All tested protected routes redirect logged-out users to `/login?next=...`.
- **Senior-role escalation is blocked:** a College admin granting the **Principal** role gets
  `status: "waiting"` — the change is sent to the Principal and nothing changes until approved.
  The pending request is visible and can be withdrawn.
- Role-based page restrictions work (`/drives`, `/accreditation`, `/assessments`).

## Additional observations (not bugs)

- Login redirect to `/roles` takes ~2–4 s.
- `/dashboard` redirects to `/roles` (no separate dashboard for this role).
- `/settings`, `/users`, `/admin`, `/students`, `/staff`, `/classes`, `/reports` return 404 (do not exist).
- Billing shows 27 seats vs 26 students on the roster — the UI explains it counts sign-ins of
  students no longer on the list.
- Classwork assignments have create/read/delete but **no edit/update UI**.

## Test evidence

Screenshots in [screenshots/](screenshots/). Screenshots containing student/staff table data
were intentionally excluded to avoid publishing personal data.
