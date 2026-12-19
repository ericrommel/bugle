import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, expect, test } from 'playwright/test';

const dist = path.resolve('dist');

test('a short session finishes after the popup page is closed', async () => {
  const userData = await mkdtemp(path.join(tmpdir(), 'splittimer-e2e-'));
  const context = await chromium.launchPersistentContext(userData, {
    headless: false,
    args: [
      `--disable-extensions-except=${dist}`,
      `--load-extension=${dist}`,
      '--no-first-run',
      '--disable-default-apps',
    ],
  });
  try {
    const extensionId = await extensionIdFrom(context);
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(page.locator('#primary')).toHaveText('Start');
    await expect(page.getByRole('radio', { name: 'System' })).toBeChecked();
    await page.getByRole('radio', { name: 'Dark' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('radio', { name: 'System' }).check();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme');
    await page.locator('#duration-hours').fill('0');
    await page.locator('#duration-minutes').fill('0');
    await page.locator('#duration-seconds').fill('3');
    await page.locator('#split-toggle').uncheck();
    await expect(page.locator('#clock')).toHaveText('0:03');
    await expect(page.locator('.preset-name')).toHaveText('Gaming session');
    const stayedOpen = await startSession(page);
    if (stayedOpen) {
      await expect(page.locator('#status')).toHaveText('Running');
      await page.close();
    }

    const again = await context.newPage();
    await again.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(again.locator('#status')).toHaveText('Completed', { timeout: 20_000 });
  } finally {
    await context.close();
    await rm(userData, { recursive: true, force: true });
  }
});

test('settings tabs show intervals, alerts, sounds, and presets', async () => {
  const userData = await mkdtemp(path.join(tmpdir(), 'splittimer-e2e-'));
  const context = await chromium.launchPersistentContext(userData, {
    headless: false,
    args: [
      `--disable-extensions-except=${dist}`,
      `--load-extension=${dist}`,
      '--no-first-run',
      '--disable-default-apps',
    ],
  });
  try {
    const extensionId = await extensionIdFrom(context);
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(page.getByRole('heading', { name: 'Bugle settings' })).toBeVisible();
    await expect(page.getByText(/Editing Gaming session/)).toBeVisible();
    await expect(page.locator('#session-hours')).toBeEnabled();
    const theme = page.getByRole('group', { name: 'Theme' });
    await theme.getByRole('radio', { name: 'Dark' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
      .toBe('rgb(19, 21, 24)');
    await theme.getByRole('radio', { name: 'Light' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
      .toBe('rgb(242, 243, 245)');
    await theme.getByRole('radio', { name: 'System' }).check();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme');
    await expect(page.evaluate(() => localStorage.getItem('splittimer-theme'))).resolves.toBeNull();
    const timerTab = page.getByRole('button', { name: 'Timer', exact: true });
    await expect(timerTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('Precise mode is on.')).toBeVisible();
    expect(await topHit(page, '#session-hours')).toMatchObject({
      id: 'session-hours',
      panelId: 'panel-timer',
      hidden: '',
    });
    const sleepNote = page.getByRole('checkbox', { name: /asleep/ });
    await sleepNote.uncheck();
    await expect(sleepNote).not.toBeChecked();

    await page.getByRole('button', { name: 'Intervals', exact: true }).click();
    const intervals = page.locator('#panel-intervals');
    const split = intervals.getByRole('checkbox', { name: 'Split this session into intervals' });
    expect(await topHit(page, '#panel-intervals input[type="checkbox"]')).toMatchObject({
      panelId: 'panel-intervals',
      hidden: '',
    });
    await expect(split).toBeChecked();
    await split.uncheck();
    await expect(intervals.getByText('The session runs as one block.')).toBeVisible();
    await split.check();
    await intervals.getByRole('radio', { name: 'Custom lengths' }).check();
    const name = intervals.getByRole('textbox', { name: 'Name for interval 1' });
    await name.fill('Warm-up');
    await expect(name).toHaveValue('Warm-up');
    const seconds = intervals.getByRole('spinbutton', { name: 'Seconds' }).first();
    await seconds.fill('15');
    await expect(seconds).toHaveValue('15');
    await expect(intervals.getByRole('radio', { name: 'Custom lengths' })).toBeChecked();
    const mismatch = intervals.getByText(/The session is/);
    await expect(mismatch).toBeVisible();
    await expect(mismatch).toHaveClass(/warn/);
    await intervals.getByRole('button', { name: 'Use this total' }).click();

    await page.getByRole('button', { name: 'Alerts', exact: true }).click();
    await page.getByRole('button', { name: 'Add alert' }).click();
    await expect(page.getByRole('button', { name: /Delete alert/ })).toHaveCount(6);

    await page.getByRole('button', { name: 'Sounds', exact: true }).click();
    const pauseSound = page
      .getByRole('group', { name: 'Session paused' })
      .getByRole('checkbox', { name: 'Play the sound' });
    await pauseSound.check();
    await expect(pauseSound).toBeChecked();

    await page.getByRole('button', { name: 'Presets', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Gaming session' })).toBeVisible();
    await page.getByRole('button', { name: 'Duplicate' }).first().click();
    await expect(page.getByRole('heading', { name: 'Copy of Gaming session' })).toBeVisible();

    const headerStart = page.locator('.top').getByRole('button', { name: 'Start', exact: true });
    await expect(headerStart).toBeEnabled();
    await headerStart.click();
    await expect(
      page.getByText(/Running · .+ left\. This session keeps the settings it started with/),
    ).toBeVisible();
    await expect(headerStart).toBeDisabled();
    await page.getByRole('button', { name: 'Presets', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Start Gaming session' })).toBeDisabled();
    await page.getByRole('button', { name: 'Timer', exact: true }).click();
    const sessionSeconds = page.locator('#session-seconds');
    await expect(sessionSeconds).toBeEnabled();
    await sessionSeconds.fill('9');
    await expect(sessionSeconds).toHaveValue('9');
    await page.waitForTimeout(1200);
    await expect(sessionSeconds).toHaveValue('9');
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect(page.locator('#session-banner')).toHaveCount(0);
    await expect(sessionSeconds).toHaveValue('9');
    await expect(page.getByText(/Make them match before starting/)).toBeVisible();
    await expect(headerStart).toBeDisabled();
    await page.getByRole('button', { name: 'Intervals', exact: true }).click();
    await page.getByRole('button', { name: 'Use this total' }).click();
    await expect(headerStart).toBeEnabled();
    await page.getByRole('button', { name: 'Presets', exact: true }).click();
    await page.getByRole('button', { name: 'Reset built-in presets' }).click();
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    const gaming = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: 'Gaming session', exact: true }) });
    await expect(gaming.getByText('1 hr · 2 equal intervals')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Copy of Gaming session' })).toBeVisible();
  } finally {
    await context.close();
    await rm(userData, { recursive: true, force: true });
  }
});

test('a paused session keeps its remaining time after the popup closes', async () => {
  const userData = await mkdtemp(path.join(tmpdir(), 'splittimer-e2e-'));
  const context = await chromium.launchPersistentContext(userData, {
    headless: false,
    args: [
      `--disable-extensions-except=${dist}`,
      `--load-extension=${dist}`,
      '--no-first-run',
      '--disable-default-apps',
    ],
  });
  try {
    const extensionId = await extensionIdFrom(context);
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(page.locator('#primary')).toHaveText('Start');
    await page.locator('details.presets > summary').click();
    await page.getByRole('radio', { name: /Study session/ }).check();
    await expect(page.locator('.preset-name')).toHaveText('Study session');
    await page.locator('#duration-hours').fill('0');
    await page.locator('#duration-minutes').fill('0');
    await page.locator('#duration-seconds').fill('40');
    await page.locator('#split-toggle').uncheck();
    await expect(page.locator('.preset-name')).toHaveText('Study session');
    await expect(page.locator('#clock')).toHaveText('0:40');
    const stayedOpen = await startSession(page);
    let popup = page;
    if (!stayedOpen) {
      popup = await context.newPage();
      await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    }
    await expect(popup.locator('#status')).toHaveText('Running');
    await expect(popup.locator('.preset-kicker')).toHaveText('Next session');
    await popup.locator('#primary').click();
    await expect(popup.locator('#status')).toHaveText('Paused');
    const clock = await popup.locator('#clock').innerText();
    await popup.close();

    const again = await context.newPage();
    await again.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(again.locator('#status')).toHaveText('Paused');
    await expect(again.locator('#clock')).toHaveText(clock);
  } finally {
    await context.close();
    await rm(userData, { recursive: true, force: true });
  }
});

test('the toolbar badge keeps counting after the window closes', async () => {
  const userData = await mkdtemp(path.join(tmpdir(), 'splittimer-e2e-'));
  const context = await chromium.launchPersistentContext(userData, {
    headless: false,
    args: [
      `--disable-extensions-except=${dist}`,
      `--load-extension=${dist}`,
      '--no-first-run',
      '--disable-default-apps',
    ],
  });
  try {
    const extensionId = await extensionIdFrom(context);
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await page.locator('#duration-hours').fill('0');
    await page.locator('#duration-minutes').fill('0');
    await page.locator('#duration-seconds').fill('30');
    await page.locator('#split-toggle').uncheck();
    await expect(page.locator('#clock')).toHaveText('0:30');
    const stayedOpen = await startSession(page);
    if (stayedOpen) await page.close();
    await expect.poll(() => badgeText(context), { timeout: 8_000 }).toMatch(/^\d:\d\d$/);
    const first = await badgeText(context);
    await expect.poll(() => badgeText(context), { timeout: 8_000 }).not.toBe(first);
  } finally {
    await context.close();
    await rm(userData, { recursive: true, force: true });
  }
});

test('quick controls start the current setup and can open the timer', async () => {
  const userData = await mkdtemp(path.join(tmpdir(), 'splittimer-e2e-'));
  const context = await chromium.launchPersistentContext(userData, {
    headless: false,
    args: [
      `--disable-extensions-except=${dist}`,
      `--load-extension=${dist}`,
      '--no-first-run',
      '--disable-default-apps',
    ],
  });
  try {
    const extensionId = await extensionIdFrom(context);
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/control.html`);
    await expect(page.getByRole('heading', { name: 'Bugle' })).toBeVisible();
    await expect(page.locator('.mode')).toHaveText('Gaming session');
    await expect(page.locator('#status')).toHaveText('Ready');
    await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Restart', exact: true })).toBeDisabled();
    const pagesBefore = context.pages().length;
    await page.getByRole('button', { name: 'Change setup' }).click();
    await expect(page).toHaveURL(/control\.html$/);
    expect(context.pages().length).toBe(pagesBefore);
    await expect(page.locator('.preset-name')).toHaveText('Gaming session');
    await expect(page.locator('#duration-seconds')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.body.getBoundingClientRect().width))
      .toBe(380);
    await page.getByRole('button', { name: 'Quick controls' }).click();
    await expect(page.getByRole('button', { name: 'Change setup' })).toBeVisible();
    await expect(page.locator('#duration-seconds')).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(() => document.body.getBoundingClientRect().width))
      .toBe(208);
  } finally {
    await context.close();
    await rm(userData, { recursive: true, force: true });
  }
});

async function topHit(
  page: import('playwright').Page,
  selector: string,
): Promise<{ id: string; panelId: string; hidden: string }> {
  return page.locator(selector).evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    const panel = hit?.closest('[role="tabpanel"]');
    return {
      id: hit instanceof HTMLElement ? hit.id : '',
      panelId: panel?.id ?? '',
      hidden: panel?.getAttribute('hidden') ?? '',
    };
  });
}

/** Start closes a real popup. A tab that ignores window.close() stays open. */
async function startSession(page: import('playwright').Page): Promise<boolean> {
  const stayedOpen = page.waitForEvent('close', { timeout: 2_000 }).then(
    () => false,
    () => !page.isClosed(),
  );
  await page.locator('#primary').click();
  return stayedOpen;
}

async function badgeText(context: import('playwright').BrowserContext): Promise<string> {
  let [worker] = context.serviceWorkers();
  if (!worker) worker = await context.waitForEvent('serviceworker');
  return worker.evaluate(async () => chrome.action.getBadgeText({}));
}

async function extensionIdFrom(context: import('playwright').BrowserContext): Promise<string> {
  let [worker] = context.serviceWorkers();
  if (!worker) worker = await context.waitForEvent('serviceworker');
  const id = new URL(worker.url()).host;
  if (!id) throw new Error('The extension did not start.');
  return id;
}
