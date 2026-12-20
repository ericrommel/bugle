import { expect, test, type BrowserContext, type Page } from 'playwright/test';
import {
  badgeText,
  closeExtension,
  extensionIdFrom,
  extensionWorker,
  launchExtension,
  startSession,
} from './helpers';

test('a short session finishes after the popup page is closed', async () => {
  const { context, userData } = await launchExtension();
  try {
    const extensionId = await extensionIdFrom(context);
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(page.locator('#primary')).toHaveText('Start');
    // Idle shows one primary button. Skip, Restart, and Stop wait for a running session.
    await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Restart', exact: true })).toHaveCount(0);
    const theme = page.locator('#theme-toggle');
    await expect(theme).toHaveAttribute('aria-label', 'Theme: System');
    await theme.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(theme).toHaveAttribute('aria-label', 'Theme: Light');
    await theme.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await theme.click();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme');
    await expect(page.locator('#tone-toggle')).toHaveAttribute('aria-label', /Call tone: Gentle/);

    await page.locator('#change-setup').click();
    await expect(page.getByRole('heading', { name: 'Setup' })).toBeVisible();
    await expect(page.locator('#preset-select')).toHaveValue('preset_gaming');
    await page.locator('#duration-hours').fill('0');
    await page.locator('#duration-minutes').fill('0');
    await page.locator('#duration-seconds').fill('3');
    await setSwitch(page, '#split-toggle', false);
    await expect(page.locator('#duration-help')).toHaveText('3 seconds');
    const stayedOpen = await startSession(page);
    if (stayedOpen) {
      await expect(page.locator('#status-strip')).toContainText('Running');
      await page.close();
    }

    const again = await context.newPage();
    await again.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(again.locator('#status')).toHaveText('✓ Session done', { timeout: 20_000 });
    await expect(again.locator('#primary')).toHaveText('Start');
  } finally {
    await closeExtension(context, userData);
  }
});

test('settings tabs: session, alerts, sounds, presets, and general', async () => {
  const { context, userData } = await launchExtension();
  try {
    const extensionId = await extensionIdFrom(context);
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
    await expect(page.getByText(/Editing Gaming session/).first()).toBeVisible();
    await expect(page.locator('#session-hours')).toBeEnabled();
    const theme = page.locator('.top').getByRole('group', { name: 'Theme' });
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
    await expect(page.evaluate(() => localStorage.getItem('bugle-theme'))).resolves.toBeNull();

    // Session tab: length, intervals, break.
    const sessionTab = page.getByRole('button', { name: 'Session', exact: true });
    await expect(sessionTab).toHaveAttribute('aria-selected', 'true');
    expect(await topHit(page, '#session-hours')).toMatchObject({
      id: 'session-hours',
      panelId: 'panel-session',
      hidden: '',
    });
    const panel = page.locator('#panel-session');
    const split = panel.getByRole('switch', { name: 'Split into intervals' });
    await expect(split).toHaveAttribute('aria-checked', 'true');
    await split.click();
    await expect(panel.getByText('Runs as one block.')).toBeVisible();
    await expect(page.locator('#transition-seconds')).toHaveCount(0);
    await split.click();
    await panel.getByRole('radio', { name: 'Custom' }).check();
    const name = panel.getByRole('textbox', { name: 'Name for interval 1' });
    await name.fill('Warm-up');
    await expect(name).toHaveValue('Warm-up');
    const seconds = panel
      .locator('.interval-row')
      .first()
      .getByRole('spinbutton', { name: 'Seconds' });
    await seconds.fill('15');
    await expect(seconds).toHaveValue('15');
    await expect(panel.getByRole('radio', { name: 'Custom' })).toBeChecked();
    const mismatch = panel.locator('#interval-sum');
    await expect(mismatch).toContainText('Session is 1 hour.');
    await expect(mismatch).toHaveClass(/warn/);
    await panel.getByRole('button', { name: /^Use .+ as session length$/ }).click();
    await expect(mismatch).toHaveText(/^Total: /);

    // Alerts tab: compact cards named by what they do, each with a switch and a delete button.
    await page.getByRole('button', { name: 'Alerts', exact: true }).click();
    await page.getByRole('button', { name: 'Add alert' }).click();
    const cards = page.locator('#panel-alerts .rule');
    await expect(cards).toHaveCount(6);
    await expect(cards.locator('h3')).not.toContainText([/^Alert \d/]);
    await expect(cards.last().getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    await expect(cards.last().getByRole('button', { name: /^Delete / })).toBeVisible();

    // Sounds tab: events live in a table behind a disclosure.
    await page.getByRole('button', { name: 'Sounds', exact: true }).click();
    await page.getByText('Customize each event').click();
    const pauseSound = page.getByRole('checkbox', { name: 'Play sound for Paused' });
    await pauseSound.check();
    await expect(pauseSound).toBeChecked();

    // General tab: background timing and sound.
    await page.getByRole('button', { name: 'General', exact: true }).click();
    const general = page.locator('#panel-general');
    await expect(general.getByText(/^Precise is on\./)).toBeVisible();
    const keepalive = general.getByRole('group', { name: 'Sound while running' });
    await expect(keepalive.getByRole('radio', { name: 'Near-silent tone' })).toBeChecked();
    await expect(page.locator('#keepalive-volume')).toBeDisabled();
    await keepalive.getByRole('radio', { name: 'Pink noise' }).check();
    await expect(page.locator('#keepalive-volume')).toBeEnabled();
    await expect(page.locator('#keepalive-volume')).toHaveValue('25');
    await page.locator('#keepalive-volume').fill('40');
    await expect(general.locator('output[for="keepalive-volume"]')).toHaveText('40%');
    await expect.poll(() => savedFocus(context)).toBe('pink:0.4');
    const sleepNote = general.getByRole('checkbox', { name: /sleeps/ });
    await sleepNote.uncheck();
    await expect(sleepNote).not.toBeChecked();

    // Presets tab: one row per preset, actions in a menu.
    await page.getByRole('button', { name: 'Presets', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Gaming session', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'More for Gaming session' }).click();
    await page.getByRole('menuitem', { name: 'Duplicate' }).click();
    await expect(page.getByRole('heading', { name: 'Copy of Gaming session' })).toBeVisible();

    const headerStart = page.locator('.top').getByRole('button', { name: 'Start session' });
    await expect(headerStart).toBeEnabled();
    await headerStart.click();
    await expect(
      page.getByText(/Running · .+ left\. This session keeps the settings it started with/),
    ).toBeVisible();
    await expect(headerStart).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Start Gaming session' })).toBeDisabled();
    await page.getByRole('button', { name: 'General', exact: true }).click();
    await expect(keepalive.getByRole('radio', { name: 'Pink noise' })).toBeChecked();
    await expect(general.getByRole('button', { name: 'Preview', exact: true })).toBeDisabled();
    await expect(general.getByText('Playing now.')).toBeVisible();
    await page.getByRole('button', { name: 'Session', exact: true }).click();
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
    await page.getByRole('button', { name: /^Use .+ as session length$/ }).click();
    await expect(headerStart).toBeEnabled();
    await page.getByRole('button', { name: 'General', exact: true }).click();
    await expect(general.getByRole('button', { name: 'Preview', exact: true })).toBeEnabled();
    await expect(general.getByText('Plays while a Precise timer runs')).toBeVisible();
    await page.getByRole('button', { name: 'Presets', exact: true }).click();
    await page.getByRole('button', { name: 'Reset all built-in presets…' }).click();
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    const gaming = page
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: 'Gaming session', exact: true }) });
    await expect(gaming.getByText('1 hr · 2 equal intervals')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Copy of Gaming session' })).toBeVisible();
  } finally {
    await closeExtension(context, userData);
  }
});

test('a paused session keeps its remaining time after the popup closes', async () => {
  const { context, userData } = await launchExtension();
  try {
    const extensionId = await extensionIdFrom(context);
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await page.locator('#change-setup').click();
    await page.locator('#preset-select').selectOption('preset_study');
    await expect(page.locator('#preset-select')).toHaveValue('preset_study');
    await page.locator('#duration-hours').fill('0');
    await page.locator('#duration-minutes').fill('0');
    await page.locator('#duration-seconds').fill('40');
    await setSwitch(page, '#split-toggle', false);
    await expect(page.locator('#preset-select')).toHaveValue('preset_study');
    await expect(page.locator('#duration-help')).toHaveText('40 seconds');
    await startSession(page);
    if (!page.isClosed()) await page.close();

    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(popup.locator('#status')).toHaveText('Running');
    await expect(popup.locator('#change-setup')).toContainText('Study session');
    await expect(popup.locator('#clock')).toHaveAttribute('data-state', /running|final/);
    await expect(popup.getByRole('slider', { name: 'Session position' })).toBeVisible();
    await popup.locator('#primary').click();
    await expect(popup.locator('#status')).toHaveText('Paused');
    await expect(popup.locator('#primary')).toHaveText('Resume');
    await expect(popup.locator('#clock')).toHaveAttribute('data-state', 'paused');
    // The progress bar moves the session: to the end (1 s short of done) and back to the start.
    const seek = popup.getByRole('slider', { name: 'Session position' });
    await seek.focus();
    await seek.press('End');
    await expect(popup.locator('#clock')).toHaveText('0:01');
    await expect(popup.locator('#status')).toHaveText('Paused');
    await seek.press('Home');
    await expect(popup.locator('#clock')).toHaveText('0:40');
    await seek.press('ArrowRight');
    await expect(popup.locator('#clock')).toHaveText('0:35');
    await expect(seek).toHaveAttribute('aria-valuetext', '0:35 left');
    const clock = await popup.locator('#clock').innerText();
    await popup.close();

    const again = await context.newPage();
    await again.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(again.locator('#status')).toHaveText('Paused');
    await expect(again.locator('#clock')).toHaveText(clock);
  } finally {
    await closeExtension(context, userData);
  }
});

test('the toolbar badge keeps updating after the window closes', async () => {
  const { context, userData } = await launchExtension();
  try {
    const extensionId = await extensionIdFrom(context);
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect.poll(() => badgeTitle(context)).toBe('Bugle · Ready');
    await page.locator('#change-setup').click();
    await page.locator('#duration-hours').fill('0');
    await page.locator('#duration-minutes').fill('0');
    await page.locator('#duration-seconds').fill('20');
    await setSwitch(page, '#split-toggle', false);
    await expect(page.locator('#duration-help')).toHaveText('20 seconds');
    const stayedOpen = await startSession(page);
    if (stayedOpen) await page.close();
    // Whole minutes, copper in the final minute, dark text on the badge.
    await expect.poll(() => badgeText(context), { timeout: 8_000 }).toBe('1');
    await expect.poll(() => badgeColor(context)).toEqual([184, 100, 58, 255]);
    await expect.poll(() => badgeTitle(context)).toMatch(/^Bugle · 0:[0-2]\d left · Running$/);
    await expect.poll(() => badgeText(context), { timeout: 40_000 }).toBe('Done');
    await expect.poll(() => badgeTitle(context)).toBe('Bugle · Session done');
  } finally {
    await closeExtension(context, userData);
  }
});

test('quick view opens the setup view and both share the tone', async () => {
  const { context, userData } = await launchExtension();
  try {
    const extensionId = await extensionIdFrom(context);
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(page.getByRole('heading', { name: 'Bugle' })).toBeVisible();
    await expect(page.locator('#change-setup')).toContainText('Gaming session');
    await expect(page.locator('#status')).toHaveCount(0);
    await expect(page.locator('#clock')).toHaveAttribute('data-state', 'idle');
    await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Skip interval' })).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(() => document.body.getBoundingClientRect().width))
      .toBe(280);
    const pagesBefore = context.pages().length;
    await page.locator('#change-setup').click();
    await expect(page).toHaveURL(/popup\.html$/);
    expect(context.pages().length).toBe(pagesBefore);
    await expect(page.getByRole('heading', { name: 'Setup' })).toBeVisible();
    await expect(page.locator('#duration-seconds')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible();
    await expect(page.locator('#status-strip')).toHaveCount(0);
    await expect(page.locator('#clock')).toHaveCount(0);
    await expect(page.locator('#sound-set')).toHaveValue('bugle');
    await expect(page.locator('#primary')).toHaveText('Start');
    await expect(page.locator('#sound-set option[value="army"]')).toHaveText('Army calls');
    // The voice language is set in Settings only, not in the popup.
    await expect(page.locator('#speech-language-quick')).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(() => document.body.getBoundingClientRect().width))
      .toBe(360);

    await page.locator('#split-toggle').click();
    await expect(page.locator('#split-toggle')).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('#interval-count')).toHaveCount(0);
    await page.locator('#split-toggle').click();
    await expect(page.locator('#interval-count')).toHaveValue('2');
    await page.getByRole('button', { name: 'More intervals' }).click();
    await expect(page.locator('#interval-count')).toHaveValue('3');

    await page.getByRole('radio', { name: 'Bright' }).check();
    await expect.poll(() => savedTone(context)).toBe('bright');

    await page.getByRole('button', { name: 'Preset actions' }).click();
    await page.getByRole('menuitem', { name: 'Reset built-in presets' }).click();
    await expect(page.getByText(/Reset built-in presets\?/)).toBeVisible();
    await page.getByRole('button', { name: 'Keep', exact: true }).click();
    await expect(page.getByText(/Reset built-in presets\?/)).toHaveCount(0);

    await page.locator('#sound-set').selectOption('chime');
    await expect(page.getByRole('radio', { name: 'Bright' })).toHaveCount(0);
    await page.locator('#sound-set').selectOption('bugle');

    await page.getByRole('button', { name: 'Back to timer' }).click();
    await expect(page.locator('#change-setup')).toBeVisible();
    await expect(page.locator('#change-setup')).toBeFocused();
    await expect(page.locator('#tone-toggle')).toHaveAttribute('aria-label', /Call tone: Bright/);
    await page.locator('#tone-toggle').click();
    await expect(page.locator('#tone-toggle')).toHaveAttribute('aria-label', /Call tone: Gentle/);
    await expect.poll(() => savedTone(context)).toBe('gentle');
    await expect(page.locator('#duration-seconds')).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(() => document.body.getBoundingClientRect().width))
      .toBe(280);
  } finally {
    await closeExtension(context, userData);
  }
});

async function setSwitch(page: Page, selector: string, on: boolean): Promise<void> {
  const control = page.locator(selector);
  if ((await control.getAttribute('aria-checked')) !== String(on)) await control.click();
  await expect(control).toHaveAttribute('aria-checked', String(on));
}

async function badgeTitle(context: BrowserContext): Promise<string> {
  const worker = await extensionWorker(context);
  return worker.evaluate(async () => chrome.action.getTitle({}));
}

async function badgeColor(context: BrowserContext): Promise<number[]> {
  const worker = await extensionWorker(context);
  return worker.evaluate(async () => [...(await chrome.action.getBadgeBackgroundColor({}))]);
}

async function savedTone(context: BrowserContext): Promise<string> {
  const worker = await extensionWorker(context);
  return worker.evaluate(async () => {
    const stored = await chrome.storage.local.get('bugle');
    const value = stored.bugle as { prefs?: { bugleTone?: string } } | undefined;
    return value?.prefs?.bugleTone ?? '';
  });
}

async function savedFocus(context: BrowserContext): Promise<string> {
  const worker = await extensionWorker(context);
  return worker.evaluate(async () => {
    const stored = await chrome.storage.local.get('bugle');
    const value = stored.bugle as {
      prefs?: { keepaliveSound?: string; keepaliveVolume?: number };
    };
    const sound = value.prefs?.keepaliveSound ?? '';
    const volume = value.prefs?.keepaliveVolume ?? '';
    return `${sound}:${volume}`;
  });
}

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
