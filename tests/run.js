// Nucleus QA suite (Playwright, plain Node runner).
// Config via env: BASE_URL, NUCLEUS_USERNAME, NUCLEUS_PASSWORD, PROXY_SERVER (optional), HEADED.
// Credentials are read from the environment and are never logged or committed.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE_URL || 'https://13-205-157-186.sslip.io/';
const SHOTS = path.join(__dirname, '..', 'test-results', 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(name, pass, detail = '', knownBug = false) {
  results.push({ name, pass, knownBug });
  const tag = pass ? 'PASS' : knownBug ? 'KNOWN BUG' : 'FAIL';
  console.log(`${tag} ${name}${detail ? ' — ' + detail : ''}`);
}
const visibleBtn = (page, text) => page.locator('button:visible', { hasText: text }).first();

async function login(page) {
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await page.locator('input:not([type="password"])').first().fill(process.env.NUCLEUS_USERNAME);
  await page.locator('input[type="password"]').fill(process.env.NUCLEUS_PASSWORD);
  await visibleBtn(page, 'Log in').click();
  await page.waitForURL('**/roles', { timeout: 30000 }).catch(() => {});
}

(async () => {
  if (!process.env.NUCLEUS_USERNAME || !process.env.NUCLEUS_PASSWORD) {
    console.error('Set NUCLEUS_USERNAME and NUCLEUS_PASSWORD in the environment.');
    process.exit(1);
  }
  const launchOptions = { headless: !process.env.HEADED };
  if (process.env.PROXY_SERVER) launchOptions.proxy = { server: process.env.PROXY_SERVER };
  const browser = await chromium.launch(launchOptions);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const consoleErrors = [];
  page.on('pageerror', e => consoleErrors.push(e.message));

  // 1. Login page renders
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  check('login page title is Nucleus', (await page.title()) === 'Nucleus');
  await page.screenshot({ path: path.join(SHOTS, '01-login-page.png'), fullPage: true });

  // 2. Empty login is blocked by required fields, no POST sent
  let loginPosts = 0;
  page.on('request', r => { if (r.method() === 'POST' && r.url().includes('/api/auth/login')) loginPosts++; });
  await visibleBtn(page, 'Log in').click();
  await page.waitForTimeout(1000);
  const validity = await page.evaluate(() =>
    [...document.querySelectorAll('input')].filter(i => i.offsetWidth || i.offsetHeight)
      .map(i => ({ required: i.required, valid: i.checkValidity() })));
  check('empty login blocked by required fields', validity.some(v => v.required && !v.valid));
  check('empty login sends no login POST', loginPosts === 0);

  // 3. Show/hide password
  await page.locator('input[type="password"]').fill('something');
  await visibleBtn(page, 'Show').click();
  check('Show reveals password', await page.locator('input').nth(1).getAttribute('type') === 'text');
  await visibleBtn(page, 'Hide').click();
  check('Hide masks password', await page.locator('input').nth(1).getAttribute('type') === 'password');

  // 4. Invalid login (nonexistent user) shows an error
  await page.locator('input:not([type="password"])').first().fill('no.such.user.invalid');
  await page.locator('input[type="password"]').fill('wrong-password');
  await visibleBtn(page, 'Log in').click();
  await page.waitForTimeout(3000);
  check('invalid login shows error, stays on login page',
    !page.url().includes('/roles') && /invalid|incorrect|failed|not found/i.test(await page.locator('body').innerText()),
    page.url());
  await page.screenshot({ path: path.join(SHOTS, '03-invalid-login.png') });

  // 5. Public legal pages
  const meCalls = [];
  page.on('response', r => { if (r.url().includes('/api/me')) meCalls.push(r.status()); });
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await page.getByText('Terms of Use', { exact: true }).click();
  await page.waitForTimeout(2500);
  check('Terms of Use opens', /terms of use/i.test(await page.locator('body').innerText()));
  check('public legal page triggers no /api/me call', meCalls.length === 0, JSON.stringify(meCalls), true);

  // 6. Forgot password opens support flow (nothing is submitted)
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await visibleBtn(page, 'Forgot password?').click();
  await page.waitForTimeout(1500);
  check('Forgot password opens support flow', await page.locator('text=/support/i').first().isVisible().catch(() => false));

  // 7. Mobile layout
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  check('mobile login has no horizontal overflow',
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.screenshot({ path: path.join(SHOTS, '05-mobile-login.png'), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 900 });

  // 8. Valid login
  await login(page);
  check('valid login reaches /roles', page.url().includes('/roles'), page.url());

  // 9. Roster loads and search filters
  await page.goto(BASE + 'roster', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2500);
  check('roster shows student stats', /\d+ students/.test(await page.locator('body').innerText()));
  await page.getByPlaceholder('Search a name or roll number').fill('zzzz-no-match');
  await page.waitForTimeout(1000);
  check('roster search no-match state', /no .*match|no .*found|\b0\b/i.test(await page.locator('body').innerText()));
  await page.getByPlaceholder('Search a name or roll number').fill('');

  // 10. Add student form accepts input (never submitted by this suite)
  await page.locator('summary', { hasText: 'Or add one student' }).click();
  await page.waitForTimeout(500);
  await visibleBtn(page, 'Add student').click();
  await page.waitForTimeout(500);
  await page.getByPlaceholder('Roll number', { exact: true }).fill('TESTROLL001');
  await page.getByPlaceholder('Name', { exact: true }).fill('Test Student');
  check('Add student form accepts input',
    await page.getByPlaceholder('Roll number', { exact: true }).inputValue() === 'TESTROLL001');
  await page.keyboard.press('Escape');

  // 11. Lab search and theme toggle
  await page.goto(BASE + 'lab', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);
  await page.getByPlaceholder(/Find a lab/).fill('robotics');
  await page.waitForTimeout(1000);
  check('lab search filters results', /robotics/i.test(await page.locator('body').innerText()));
  await page.getByPlaceholder(/Find a lab/).fill('');
  const before = await page.evaluate(() => document.documentElement.dataset.theme || 'light');
  await visibleBtn(page, 'Theme:').click();
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => document.documentElement.dataset.theme || 'light');
  check('theme toggle switches theme', before !== after, `${before} -> ${after}`);
  await visibleBtn(page, 'Theme:').click();

  // 12. AI-Ready page (known bug BUG-1)
  await page.goto(BASE + 'ai-ready', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
  check('AI-Ready page loads', !/could not load/i.test(await page.locator('body').innerText()),
    'API /api/ai-ready returns 403; see BUG_REPORT.md', true);
  await page.screenshot({ path: path.join(SHOTS, '08-ai-ready-bug.png'), fullPage: true });

  // 13. Sign out
  await page.goto(BASE + 'roles', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);
  await visibleBtn(page, 'Sign Out').click();
  await page.waitForTimeout(3000);
  check('sign out returns to login page', !page.url().includes('/roles'), page.url());

  check('no uncaught page errors', consoleErrors.length === 0, JSON.stringify(consoleErrors));

  await browser.close();
  const failed = results.filter(r => !r.pass && !r.knownBug);
  const knownBugs = results.filter(r => !r.pass && r.knownBug);
  console.log(`\n${results.length - failed.length - knownBugs.length}/${results.length} checks passed, ${knownBugs.length} known bug(s)`);
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
