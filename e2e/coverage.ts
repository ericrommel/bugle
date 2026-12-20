import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { clearInterval, clearTimeout, setInterval, setTimeout } from 'node:timers';
import type { BrowserContext, Page, Worker } from 'playwright/test';
import { mergeCoverage } from '../scripts/coverage-data.mjs';

const rawDir = path.resolve('e2e-coverage/raw');
let sequence = 0;
let instrumented: Promise<void> | null = null;

function readCoverageJson(): string | null {
  const host = globalThis as {
    __coverage__?: Record<string, unknown>;
    __bugleForwardedCoverage?: Record<string, unknown>;
  };
  const maps = [host.__coverage__, host.__bugleForwardedCoverage].filter(
    (coverage): coverage is Record<string, unknown> => Boolean(coverage),
  );
  if (maps.length === 0) return null;
  const slimMaps = maps.map((coverage) => {
    const slim: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(coverage)) {
      if (!value || typeof value !== 'object') continue;
      const file = value as { path?: unknown; statementMap?: unknown; s?: unknown };
      if (!file.statementMap || !file.s) continue;
      slim[key] = { path: file.path, statementMap: file.statementMap, s: file.s };
    }
    return slim;
  });
  return JSON.stringify(slimMaps);
}

function assertInstrumented(): Promise<void> {
  instrumented ??= readFile(path.resolve('dist/popup.js'), 'utf8').then((source) => {
    if (!source.includes('__coverage__')) {
      throw new Error(
        'dist/popup.js has no coverage counters. Build with COVERAGE=1 before Playwright coverage.',
      );
    }
  });
  return instrumented;
}

/**
 * Poll extension pages and the service worker, then flush on context.close.
 * Start calls window.close(), so the popup is gone before the context closes.
 */
export async function watchCoverage(context: BrowserContext): Promise<void> {
  await assertInstrumented();
  const id = `${process.pid}-${Date.now()}-${sequence}`;
  sequence += 1;
  const snapshots = new Map<Page | Worker, unknown>();
  let stopped = false;
  let reading = false;

  const remember = (target: Page | Worker, json: string | null): void => {
    if (!json) return;
    try {
      snapshots.set(target, JSON.parse(json) as unknown);
    } catch (error) {
      console.error('Ignored a coverage payload that was not JSON.', error);
    }
  };

  const readOne = (
    target: Page | Worker,
    evaluate: () => Promise<string | null>,
  ): Promise<void> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), 3_000);
    });
    return Promise.race([evaluate().catch(() => null), timeout]).then((json) => {
      if (timer) clearTimeout(timer);
      remember(target, json);
    });
  };

  const readTargets = async (): Promise<void> => {
    const jobs = [
      ...context.pages().map((page) => readOne(page, () => page.evaluate(readCoverageJson))),
      ...context
        .backgroundPages()
        .map((page) => readOne(page, () => page.evaluate(readCoverageJson))),
      ...context
        .serviceWorkers()
        .map((worker) => readOne(worker, () => worker.evaluate(readCoverageJson))),
    ];
    await Promise.all(jobs);
  };

  const timer = setInterval(() => {
    if (stopped || reading) return;
    reading = true;
    void readTargets().finally(() => {
      reading = false;
    });
  }, 1000);
  timer.unref();

  const originalClose = context.close.bind(context);
  const closable = context as BrowserContext & {
    close: (options?: { reason?: string }) => Promise<void>;
  };
  closable.close = async (options) => {
    if (!stopped) {
      stopped = true;
      clearInterval(timer);
      try {
        while (reading) await new Promise((resolve) => setTimeout(resolve, 50));
        await readTargets();
        const store: Record<string, unknown> = {};
        for (const snapshot of snapshots.values()) {
          const parts = Array.isArray(snapshot) ? snapshot : [snapshot];
          for (const part of parts) mergeCoverage(store, part);
        }
        await mkdir(rawDir, { recursive: true });
        await writeFile(path.join(rawDir, `${id}.coverage.json`), JSON.stringify(store));
      } catch (error) {
        console.error('Coverage flush failed.', error);
      }
    }
    return originalClose(options);
  };
}
