# Nucleus QA — Bug Report

**Application:** Nucleus — AI-powered placement preparation for college students
**URL:** https://13-205-157-186.sslip.io/ (API: https://app.neucleussystems.com)
**Test date:** 2027-01-01
**Method:** Automated browser testing (Playwright/Chromium), staff account
**Suite result:** 17/19 checks passed; 2 known bugs below

---

## BUG-1 — AI-Ready Career page fails to load (High)

- **URL:** `/ai-ready` (open via **More → AI-Ready Career — How AI is changing your job**)
- **Steps:**
  1. Log in with a staff account.
  2. Open the **AI-Ready Career** page from the navigation menu.
- **Expected:** The AI-Ready Career content loads.
- **Actual:** The page shows **"Could not load this page. Reload to try again."**
- **Evidence (browser network/console):**
  - `GET https://app.neucleussystems.com/api/ai-ready` → **403 Forbidden**
  - `Access to fetch at 'https://app.neucleussystems.com/api/classwork/news' ... blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present`
  - `Failed to load resource: net::ERR_FAILED`
- **Screenshot:** [screenshots/08-ai-ready-bug.png](screenshots/08-ai-ready-bug.png)
- **Notes:** Every other authenticated page (`/roles`, `/roster`, `/billing`, `/classwork`,
  `/good-news`, `/lab`, `/privacy`) loads correctly with HTTP 200 API responses, so this
  appears specific to the AI-Ready endpoint (403) and its news feed (missing CORS header).

## BUG-2 — Public legal pages trigger an authenticated `/api/me` request (Low)

- **URL:** Login page → **Terms of Use** / **Privacy Policy** (while logged out)
- **Steps:**
  1. Open the login page in a logged-out browser.
  2. Open **Terms of Use** or **Privacy Policy**.
- **Expected:** Public pages load without authentication errors.
- **Actual:** The pages work, but the browser console shows
  `GET https://app.neucleussystems.com/api/me` → **401 Unauthorized**.
- **Impact:** No functional breakage; noisy console errors and an unnecessary session
  request on public pages.

---

## Additional observations (not bugs)
- Login redirect to `/roles` takes ~2–4 s after a successful login.
- Roster shows 26 students (23 signed in, 3 not signed in); billing shows 27 seats in use
  (counts sign-ins of students no longer on the list, per the UI text).

## Test evidence
Screenshots in [screenshots/](screenshots/): login page, invalid-login error, forgot-password
support flow, mobile layout (390 px, no overflow), dark theme, AI-Ready failure, post-sign-out.
Screenshots containing student/staff table data were intentionally excluded to avoid
publishing personal data.
