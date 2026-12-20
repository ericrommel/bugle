import { expect, test, type BrowserContext, type Page } from 'playwright/test';
import {
  closeExtension,
  extensionIdFrom,
  extensionWorker,
  lastPlayback,
  launchExtension,
  offscreenCount,
  startSession,
} from './helpers';

test('a short split session transitions, finishes, and reaches the audio component', async () => {
  const { context, userData } = await launchExtension();
  try {
    const page = await openOptions(context);
    // Session length and the break both live on the Session tab.
    await page.locator('#session-hours').fill('0');
    await page.locator('#session-minutes').fill('0');
    await page.locator('#session-seconds').fill('8');
    await page.locator('#transition-hours').fill('0');
    await page.locator('#transition-minutes').fill('0');
    await page.locator('#transition-seconds').fill('4');
    await expect(page.locator('#session-help')).toHaveText('8 seconds');
    await expect(page.locator('#transition-help')).toHaveText('4 seconds');
    const start = page.locator('.top').getByRole('button', { name: 'Start session', exact: true });
    await expect(start).toBeEnabled();
    await start.click();
    const banner = page.locator('#session-banner');
    await expect(banner).toContainText(/Running ·/);
    await expect.poll(() => offscreenCount(context)).toBeGreaterThan(0);
    await expect(banner).toContainText(/Between intervals ·/);
    await expect(banner).toHaveCount(0);
    await expect(start).toBeEnabled();
    await expect
      .poll(async () => (await lastPlayback(context))?.status ?? '')
      .toMatch(/^(accepted|completed|failed|interrupted|gave-up)$/);
  } finally {
    await closeExtension(context, userData);
  }
});

test('pause, resume, skip, stop, and restart keep one session at a time', async () => {
  const { context, userData } = await launchExtension();
  try {
    const extensionId = await extensionIdFrom(context);
    let page = await openPopup(context, extensionId);
    page = await begin(page, context, extensionId);
    await expect(page.locator('#status')).toHaveText('1 of 2');
    await expect(page.locator('#primary')).toHaveText('Pause');
    await page.locator('#primary').click();
    await expect(page.locator('#status')).toHaveText('Paused · 1 of 2');
    await page.locator('#primary').click();
    await expect(page.locator('#status')).toHaveText('1 of 2');
    await page.getByRole('button', { name: 'Skip interval' }).click();
    await expect(page.locator('#status')).toHaveText('Break · Next: Interval 2');
    await expect(page.locator('#clock')).toHaveAttribute('data-state', 'break');
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect(page.locator('#status')).toHaveText('✓ Session done');
    await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveCount(0);
    page = await begin(page, context, extensionId);
    await expect(page.locator('#status')).toHaveText('1 of 2');
    page = await clickMaybeClose(
      page,
      context,
      extensionId,
      page.getByRole('button', { name: 'Restart', exact: true }),
    );
    await expect(page.locator('#status')).toHaveText('1 of 2');
    await expect(page.locator('#clock')).toHaveText(/^(30:00|29:5\d)$/);
  } finally {
    await closeExtension(context, userData);
  }
});

test('voice language is saved and an alert type edit survives reload', async () => {
  const { context, userData } = await launchExtension();
  try {
    const page = await openOptions(context);
    await page.getByRole('button', { name: 'Alerts', exact: true }).click();
    const when = page.locator('#panel-alerts select').first();
    await when.selectOption({ value: 'elapsed' });
    await expect(when).toHaveValue('elapsed');

    await page.getByRole('button', { name: 'Sounds', exact: true }).click();
    await page.locator('#speech-language').selectOption('es');
    // Voice language lives only in Sounds and General, and both show the same preference.
    await expect(page.locator('#top-language')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Preview voice' })).toBeVisible();
    await expect(page.getByText('Quedan 5 minutos.')).toBeVisible();
    await page.getByRole('button', { name: 'Preview voice' }).click();
    await expect.poll(() => savedChoice(context)).toBe('es:elapsed');

    await page.reload();
    await page.getByRole('button', { name: 'Alerts', exact: true }).click();
    await expect(page.locator('#panel-alerts select').first()).toHaveValue('elapsed');
    await page.getByRole('button', { name: 'Sounds', exact: true }).click();
    await expect(page.locator('#speech-language')).toHaveValue('es');
    await page.getByRole('button', { name: 'General', exact: true }).click();
    await expect(page.locator('#general-language')).toHaveValue('es');
    await page.locator('#general-language').selectOption('pt-BR');
    await page.getByRole('button', { name: 'Sounds', exact: true }).click();
    await expect(page.locator('#speech-language')).toHaveValue('pt-BR');
    await expect(page.getByText('Faltam 5 minutos.')).toBeVisible();
  } finally {
    await closeExtension(context, userData);
  }
});

test('Army calls: set, army choice, end-of-day opt-in and every preview', async () => {
  const { context, userData } = await launchExtension();
  try {
    const page = await openOptions(context);
    await page.getByRole('button', { name: 'Sounds', exact: true }).click();
    await expect(page.locator('#sound-set')).toHaveValue('bugle');
    await expect(page.locator('#army-variant')).toHaveCount(0);
    await page.locator('#sound-set').selectOption('army');
    await expect(page.locator('#army-variant')).toHaveValue('auto');
    await page.locator('#army-variant').selectOption('pt-BR');
    await page.getByLabel('Play end-of-day call when the session finishes').check();
    await expect(page.locator('#army-end-of-day-hint')).toContainText('Silêncio');
    await page.getByText('Hear every call').click();
    await expect(page.locator('.army-previews button')).toHaveCount(18);
    for (const name of [
      'Alvorada',
      'Instrução ou Exercício',
      'Rancho',
      'Revista do Recolher',
      'Retirar',
      'Silêncio',
      'Diana',
      'Llamada',
      'Fajina',
      'Atención',
      'Retreta',
      'Silencio',
      'Reveille',
      'Fatigue Call',
      'Mess Call',
      'First Call',
      'Recall',
      'Taps',
    ]) {
      await expect(page.locator('.army-previews').getByText(name, { exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: /^Preview Alvorada/ }).click();
    await expect
      .poll(() =>
        extensionWorker(context).then((worker) =>
          worker.evaluate(async () => {
            const stored = await chrome.storage.local.get('bugle');
            const state = stored.bugle as {
              prefs: { armyVariant: string; armyEndOfDay: boolean };
              draft: { sounds: { sessionStartSoundId: string } };
            };
            return `${state.prefs.armyVariant}:${state.prefs.armyEndOfDay}:${state.draft.sounds.sessionStartSoundId}`;
          }),
        ),
      )
      .toBe('pt-BR:true:army-start');
  } finally {
    await closeExtension(context, userData);
  }
});

test('an extension reload keeps the running session when the timer is opened again', async () => {
  let active = await launchExtension();
  try {
    const extensionId = await extensionIdFrom(active.context);
    const page = await openOptions(active.context);
    const start = page.locator('.top').getByRole('button', { name: 'Start session', exact: true });
    await expect(start).toBeEnabled();
    await start.click();
    await expect(page.locator('#session-banner')).toContainText(/Running ·/);
    // Playwright drops the extension worker after reload and does not surface the new one.
    await Promise.race([
      page.evaluate(() => {
        chrome.runtime.reload();
      }),
      page.waitForTimeout(5_000),
    ]).catch(() => undefined);
    await expect.poll(() => workerLiveness(active.context)).toMatch(/restarted|gone|closed/i);
    await active.context.close().catch(() => undefined);
    active = await launchExtension(active.userData);
    const again = await openPopup(active.context, extensionId);
    await expect(again.locator('#status')).toHaveText('1 of 2');
    await expect(again.locator('#clock')).toHaveText(/^(30:00|29:[0-5]\d)$/);
    await expect.poll(() => offscreenCount(active.context)).toBeGreaterThan(0);
  } finally {
    await closeExtension(active.context, active.userData);
  }
});

async function workerLiveness(context: BrowserContext): Promise<string> {
  const current = context.serviceWorkers()[0];
  if (!current) return 'gone';
  const answer = current
    .evaluate(() => 'alive')
    .catch((error: unknown) => {
      return error instanceof Error ? error.message : 'dead';
    });
  const timeout = new Promise<string>((resolve) => setTimeout(() => resolve('slow'), 2_000));
  return Promise.race([answer, timeout]);
}

async function savedChoice(context: BrowserContext): Promise<string> {
  const worker = await extensionWorker(context);
  return worker.evaluate(async () => {
    const stored = await chrome.storage.local.get('bugle');
    const value = stored.bugle as {
      prefs?: { speechLanguage?: string };
      draft?: { rules?: Array<{ type?: string }> };
    };
    const language = value.prefs?.speechLanguage ?? '';
    const type = value.draft?.rules?.[0]?.type ?? '';
    return `${language}:${type}`;
  });
}

async function openOptions(context: BrowserContext): Promise<Page> {
  const extensionId = await extensionIdFrom(context);
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  return page;
}

async function openPopup(context: BrowserContext, extensionId: string): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.locator('#primary')).toBeVisible();
  return page;
}

async function begin(page: Page, context: BrowserContext, extensionId: string): Promise<Page> {
  const stayed = await startSession(page);
  if (stayed) return page;
  return openPopup(context, extensionId);
}

async function clickMaybeClose(
  page: Page,
  context: BrowserContext,
  extensionId: string,
  control: ReturnType<Page['getByRole']>,
): Promise<Page> {
  const closed = page.waitForEvent('close', { timeout: 2_000 }).then(
    () => true,
    () => false,
  );
  await control.click();
  if (await closed) return openPopup(context, extensionId);
  return page;
}

test('What’s new opens from Settings and from a link, and voices are Woman or Man', async () => {
  const { context, userData } = await launchExtension();
  try {
    const page = await openOptions(context);
    // A new install has nothing unseen: no dot, no popup reminder.
    await expect(page.locator('#open-whats-new .new-dot')).toHaveCount(0);
    await page.locator('#open-whats-new').click();
    const dialog = page.getByRole('dialog', { name: 'What’s new in Bugle' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(
      'Setups that still used the old default chimes now use Bugle calls. Setups you changed yourself were not touched.',
    );
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();

    await page.goto(page.url().replace(/#.*$/, '') + '#whats-new');
    await page.reload();
    await expect(page.getByRole('dialog', { name: 'What’s new in Bugle' })).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Sounds', exact: true }).click();
    const voice = page.locator('#speech-voice');
    await expect(voice.getByRole('radio', { name: 'Woman', exact: true })).toBeChecked();
    await voice.getByRole('radio', { name: 'Man', exact: true }).check();
    await expect
      .poll(() =>
        extensionWorker(context).then((worker) =>
          worker.evaluate(async () => {
            const stored = await chrome.storage.local.get('bugle');
            return (stored.bugle as { prefs: { speechVoice: string } }).prefs.speechVoice;
          }),
        ),
      )
      .toBe('man');
  } finally {
    await closeExtension(context, userData);
  }
});
