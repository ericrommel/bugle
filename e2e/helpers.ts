import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright/test';

const dist = path.resolve('dist');

/** Headed Chromium with the unpacked extension. CI adds the flags a root runner needs. */
export function extensionArgs(): string[] {
  const args = [
    `--disable-extensions-except=${dist}`,
    `--load-extension=${dist}`,
    '--no-first-run',
    '--disable-default-apps',
  ];
  if (process.env.CI) {
    args.push('--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage');
  }
  return args;
}

export async function launchExtension(
  userData?: string,
): Promise<{ context: BrowserContext; userData: string }> {
  const directory = userData ?? (await mkdtemp(path.join(tmpdir(), 'bugle-e2e-')));
  const context = await chromium.launchPersistentContext(directory, {
    headless: false,
    args: extensionArgs(),
  });
  if (process.env.COVERAGE === '1') {
    const { watchCoverage } = await import('./coverage');
    await watchCoverage(context);
  }
  return { context, userData: directory };
}

export async function closeExtension(context: BrowserContext, userData: string): Promise<void> {
  await context.close().catch(() => undefined);
  await rm(userData, { recursive: true, force: true });
}

export async function extensionWorker(context: BrowserContext) {
  let [worker] = context.serviceWorkers();
  if (!worker) worker = await context.waitForEvent('serviceworker');
  return worker;
}

export async function extensionIdFrom(context: BrowserContext): Promise<string> {
  const worker = await extensionWorker(context);
  const id = new URL(worker.url()).host;
  if (!id) throw new Error('The extension did not start.');
  return id;
}

/** Start closes a real popup. A tab that ignores window.close() stays open. */
export async function startSession(page: Page): Promise<boolean> {
  const stayedOpen = page.waitForEvent('close', { timeout: 2_000 }).then(
    () => false,
    () => !page.isClosed(),
  );
  await page.locator('#primary').click();
  return stayedOpen;
}

export async function badgeText(context: BrowserContext): Promise<string> {
  const worker = await extensionWorker(context);
  return worker.evaluate(async () => chrome.action.getBadgeText({}));
}

export async function lastPlayback(
  context: BrowserContext,
): Promise<{ id: string; status: string; at: number } | null> {
  const worker = await extensionWorker(context);
  return worker.evaluate(async () => {
    const stored = await chrome.storage.local.get('splittimer-last-playback');
    const value = stored['splittimer-last-playback'] as
      { id?: unknown; status?: unknown; at?: unknown } | undefined;
    if (!value || typeof value.id !== 'string' || typeof value.status !== 'string') return null;
    return { id: value.id, status: value.status, at: typeof value.at === 'number' ? value.at : 0 };
  });
}

export async function offscreenCount(context: BrowserContext): Promise<number> {
  const worker = await extensionWorker(context);
  const count = worker.evaluate(async () => {
    const getContexts = chrome.runtime.getContexts as (filter: {
      contextTypes: string[];
    }) => Promise<chrome.runtime.ExtensionContext[]>;
    const found = await getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
    return found.length;
  });
  const timeout = new Promise<number>((_, reject) => {
    setTimeout(() => reject(new Error('Timed out counting offscreen documents.')), 8_000);
  });
  return Promise.race([count, timeout]);
}
