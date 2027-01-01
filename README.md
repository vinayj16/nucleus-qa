# Nucleus QA

Playwright test suite, screenshots, and bug report for the Nucleus college placement app
(`https://13-205-157-186.sslip.io/`).

## Contents
- `TESTING_REPORT.md` — full testing report: setup, per-area working status, issues, screenshots
- `tests/run.js` — 19-check QA suite (login, validation, roster, lab, theme, sign-out)
- `BUG_REPORT.md` — confirmed bugs with steps, evidence, and screenshots
- `screenshots/` — captured evidence (login, mobile, dark theme, bug evidence)
- `tools/local-proxy.js` — optional loopback CONNECT bridge for sandboxed environments
  whose egress requires an authenticated proxy (reads `https_proxy`, never logs credentials)

## Setup
```bash
npm install
npx playwright install chromium
```

## Configuration (environment variables)
| Variable | Purpose |
|---|---|
| `BASE_URL` | App base URL (default: the Nucleus site) |
| `NUCLEUS_USERNAME` | Test account username |
| `NUCLEUS_PASSWORD` | Test account password |
| `PROXY_SERVER` | Optional proxy, e.g. `http://127.0.0.1:13789` |
| `HEADED` | Set to run a visible browser |

Never commit credentials. Use a local `.env` (gitignored) or your CI secret store.

## Run
```bash
npm test
```
Screenshots from the run are saved to `test-results/screenshots/`.
Exit code is non-zero if any unexpected check fails. The two known bugs
(see `BUG_REPORT.md`) are reported as `KNOWN BUG` and do not fail the run.

## Coverage
Login page rendering, required-field validation, show/hide password, invalid-login
error handling, legal links, forgot-password support flow, mobile layout (390px),
authenticated login, roster stats and search, add-student form input (never submitted),
lab search, light/dark theme toggle, AI-Ready page, sign-out.

## Not covered (write operations — require explicit approval before testing)
Submitting the add-student form, Give role / Rename / Remove, New password, Switch off,
setting assignments, privacy data requests, support-ticket submission, downloads.
