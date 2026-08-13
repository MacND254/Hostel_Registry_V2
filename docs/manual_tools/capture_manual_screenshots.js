const path = require('path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'manual_assets');
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const appUrl = 'http://localhost:3000';
const apiUrl = 'http://localhost:5000/api';

async function getCaptchaPayload() {
  const challengeRes = await fetch(`${apiUrl}/auth/captcha`);
  if (!challengeRes.ok) throw new Error(`Captcha challenge failed: ${challengeRes.status}`);
  const challenge = await challengeRes.json();
  const left = Number.parseInt(String(challenge.question).split('+')[0]?.trim(), 10);
  const right = Number.parseInt(String(challenge.question).split('+')[1]?.trim(), 10);
  return {
    captchaToken: challenge.captchaToken,
    captchaAnswer: String(left + right),
  };
}

async function loginAdmin() {
  const captcha = await getCaptchaPayload();
  const response = await fetch(`${apiUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@hostel.com', password: 'admin123', ...captcha }),
  });
  if (!response.ok) throw new Error(`Admin login failed: ${response.status}`);
  return response.json();
}

async function loginResident() {
  const captcha = await getCaptchaPayload();
  const response = await fetch(`${apiUrl}/student/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'CS22B011', password: 'student123', ...captcha }),
  });
  if (!response.ok) throw new Error(`Resident login failed: ${response.status}`);
  return response.json();
}

async function save(page, fileName, options = {}) {
  await page.waitForTimeout(options.delay ?? 600);
  await page.screenshot({
    path: path.join(outDir, fileName),
    fullPage: Boolean(options.fullPage),
  });
}

async function openAdminPage(browser) {
  const { token, user } = await loginAdmin();
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
  await context.addCookies([
    { name: 'hostel_registry_token', value: token, domain: 'localhost', path: '/', httpOnly: false, sameSite: 'Lax' },
  ]);
  const page = await context.newPage();
  await page.goto(appUrl, { waitUntil: 'domcontentloaded' });
  await page.evaluate(({ token, user }) => {
    localStorage.setItem('hostel_registry_token', token);
    localStorage.setItem('hostel_registry_user', JSON.stringify(user));
    localStorage.setItem('hostel_registry_permissions', JSON.stringify(user.permissions || []));
  }, { token, user });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('text=Overview', { timeout: 15000 });
  return { context, page };
}

async function openResidentPage(browser) {
  const { token } = await loginResident();
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(appUrl, { waitUntil: 'domcontentloaded' });
  await page.evaluate((token) => {
    localStorage.clear();
    localStorage.setItem('hostel_resident_token', token);
  }, token);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('text=Resident Portal', { timeout: 15000 });
  return { context, page };
}

async function clickNav(page, label) {
  const button = page.getByRole('button', { name: new RegExp(label, 'i') }).first();
  await button.click();
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(900);
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: chromePath });

  const publicContext = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
  const publicPage = await publicContext.newPage();
  await publicPage.goto(appUrl, { waitUntil: 'networkidle' });
  await save(publicPage, '01-landing-page.png');
  await publicContext.close();

  const admin = await openAdminPage(browser);
  await save(admin.page, '02-admin-overview.png');
  await admin.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await save(admin.page, '03-admin-footer-desktop-download.png');

  await clickNav(admin.page, 'Hostel Blocks');
  await save(admin.page, '04-block-room-bed-inventory.png');

  await clickNav(admin.page, 'Residents');
  await save(admin.page, '05-resident-registry-sync.png');

  await clickNav(admin.page, 'Check In / Out');
  await admin.page.getByRole('button', { name: /Leave Requests/i }).click().catch(() => {});
  await save(admin.page, '06-gate-leave-requests.png');

  await clickNav(admin.page, 'Users');
  await save(admin.page, '07-rbac-users.png');
  await admin.context.close();

  const resident = await openResidentPage(browser);
  await save(resident.page, '08-resident-portal-home.png');
  await resident.page.getByRole('button', { name: /Booking/i }).click();
  await save(resident.page, '09-resident-booking.png');
  await resident.page.getByRole('button', { name: /Leave \/ Checkout/i }).click();
  await save(resident.page, '10-resident-leave-checkout.png');
  await resident.page.getByRole('button', { name: /Noticeboard/i }).click();
  await save(resident.page, '11-resident-noticeboard.png');
  await resident.context.close();

  await browser.close();
  console.log(`Screenshots written to ${outDir}`);
})().catch((err) => {
  console.error(err.stack || err.message);
  process.exit(1);
});
