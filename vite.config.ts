import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import istanbul from 'vite-plugin-istanbul';

// Playwright cannot see the offscreen document. Forward its counters to the service worker.
const offscreenRelay = `
;(() => {
  const report = () => {
    const coverage = globalThis.__coverage__;
    if (!coverage) return;
    const slim = {};
    for (const key of Object.keys(coverage)) {
      const value = coverage[key];
      if (!value || typeof value !== 'object' || !value.statementMap || !value.s) continue;
      slim[key] = { path: value.path, statementMap: value.statementMap, s: value.s };
    }
    chrome.runtime.sendMessage({ type: '__BUGLE_COVERAGE__', coverage: slim }).catch(() => {});
  };
  setInterval(report, 1000);
  addEventListener('pagehide', report);
})();
`;

const workerRelay = `
;(() => {
  chrome.runtime.onMessage.addListener((message) => {
    if (!message || message.type !== '__BUGLE_COVERAGE__' || !message.coverage) return;
    globalThis.__bugleForwardedCoverage = message.coverage;
  });
})();
`;

function relayPlaywrightCoverage(): Plugin {
  return {
    name: 'relay-playwright-coverage',
    apply: 'build',
    enforce: 'post',
    transform(code, id) {
      const file = id.split('?')[0] ?? id;
      const extra = file.endsWith('/src/offscreen/main.ts')
        ? offscreenRelay
        : file.endsWith('/src/background/index.ts')
          ? workerRelay
          : '';
      if (!extra) return;
      // Appended after instrumentation. Keep the existing map so the counters stay on source lines.
      return { code: `${code}\n${extra}`, map: this.getCombinedSourcemap() };
    },
  };
}

// COVERAGE=1 instruments the Vite build for Playwright. Vitest coverage stays on its own provider.
const instrumentForPlaywright = process.env.COVERAGE === '1';

export default defineConfig({
  base: './',
  plugins: instrumentForPlaywright
    ? [
        istanbul({
          include: ['src/**/*.ts', 'src/**/*.tsx'],
          exclude: ['**/*.d.ts'],
          extension: ['.ts', '.tsx'],
          forceBuildInstrument: true,
          checkProd: false,
          requireEnv: false,
        }),
        relayPlaywrightCoverage(),
      ]
    : [],
  esbuild: {
    jsx: 'automatic',
    jsxImportSource: 'preact',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    modulePreload: false,
    sourcemap: true,
    rollupOptions: {
      input: {
        popup: resolve('popup.html'),
        control: resolve('control.html'),
        options: resolve('options.html'),
        offscreen: resolve('offscreen.html'),
        background: resolve('src/background/index.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary'],
      reportsDirectory: 'coverage',
      include: ['src/**/*.ts', 'src/**/*.tsx'],
      exclude: ['src/**/*.d.ts'],
      all: true,
    },
  },
});
