import { realpathSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { createInstrumenter } = require('istanbul-lib-instrument');
const { createCoverageMap } = require('istanbul-lib-coverage');

const PARSER_PLUGINS = [
  'asyncGenerators',
  'bigInt',
  'classProperties',
  'classPrivateProperties',
  'classPrivateMethods',
  'dynamicImport',
  'importMeta',
  'numericSeparator',
  'objectRestSpread',
  'optionalCatchBinding',
  'topLevelAwait',
  'typescript',
];

let sourceRoot;

function srcRoot() {
  sourceRoot ??= realpathSync(path.resolve('src'));
  return sourceRoot;
}

export function normalizePath(filePath) {
  if (typeof filePath !== 'string' || filePath.length === 0) return '';
  let clean = filePath.split('?')[0];
  if (clean.startsWith('file://')) clean = decodeURIComponent(new URL(clean).pathname);
  const absolute = path.resolve(clean);
  try {
    return realpathSync(absolute);
  } catch {
    return absolute;
  }
}

function isSourceFile(filePath) {
  if (!filePath.endsWith('.ts') && !filePath.endsWith('.tsx')) return false;
  if (filePath.endsWith('.d.ts')) return false;
  return filePath.startsWith(`${srcRoot()}${path.sep}`);
}

function lineHits(fileCoverage) {
  const hits = new Map();
  const statements = fileCoverage.s ?? {};
  const statementMap = fileCoverage.statementMap ?? {};
  for (const [id, count] of Object.entries(statements)) {
    const line = statementMap[id]?.start?.line;
    if (typeof line !== 'number') continue;
    const next = Number(count) || 0;
    const previous = hits.get(line);
    if (previous === undefined || next > previous) hits.set(line, next);
  }
  return hits;
}

function coverageFromLines(filePath, hits) {
  const statementMap = {};
  const statements = {};
  let index = 0;
  for (const [line, count] of [...hits.entries()].sort((left, right) => left[0] - right[0])) {
    const key = String(index);
    statementMap[key] = { start: { line, column: 0 }, end: { line, column: 1 } };
    statements[key] = count;
    index += 1;
  }
  return {
    path: filePath,
    statementMap,
    fnMap: {},
    branchMap: {},
    s: statements,
    f: {},
    b: {},
  };
}

/** Union line hits from extension pages. Same-line snapshots keep the higher hit count. */
export function mergeCoverage(store, incoming) {
  if (!incoming || typeof incoming !== 'object') return store;
  for (const [key, fileCoverage] of Object.entries(incoming)) {
    if (!fileCoverage || typeof fileCoverage !== 'object') continue;
    if (!fileCoverage.statementMap || !fileCoverage.s) continue;
    const filePath = normalizePath(fileCoverage.path || key);
    if (!isSourceFile(filePath)) continue;
    const hits = lineHits(fileCoverage);
    const previous = store[filePath];
    if (!previous) {
      store[filePath] = coverageFromLines(filePath, hits);
      continue;
    }
    const combined = lineHits(previous);
    for (const [line, count] of hits) {
      const prior = combined.get(line);
      if (prior === undefined || count > prior) combined.set(line, count);
    }
    store[filePath] = coverageFromLines(filePath, combined);
  }
  return store;
}

function makeInstrumenter(tsx) {
  return createInstrumenter({
    coverageVariable: '__coverage__',
    coverageGlobalScope: 'globalThis',
    coverageGlobalScopeFunc: false,
    esModules: true,
    autoWrap: true,
    produceSourceMap: false,
    compact: true,
    parserPlugins: tsx ? [...PARSER_PLUGINS, 'jsx'] : PARSER_PLUGINS,
  });
}

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await sourceFiles(full)));
      continue;
    }
    if (!entry.isFile()) continue;
    const normalized = normalizePath(full);
    if (isSourceFile(normalized)) files.push(normalized);
  }
  return files;
}

function zeroHits(coverage) {
  for (const key of Object.keys(coverage.s ?? {})) coverage.s[key] = 0;
  for (const key of Object.keys(coverage.f ?? {})) coverage.f[key] = 0;
  for (const key of Object.keys(coverage.b ?? {})) {
    if (Array.isArray(coverage.b[key])) coverage.b[key].fill(0);
    else coverage.b[key] = 0;
  }
}

/**
 * Zero-hit coverage for src files the browser never loaded.
 * Do not merge this over a runtime file: the TypeScript statement map does not match
 * the Vite-instrumented one, and a merge would inflate the line count.
 */
export async function addBaseline(store) {
  const ts = makeInstrumenter(false);
  const tsx = makeInstrumenter(true);
  for (const file of await sourceFiles(srcRoot())) {
    if (store[file]) continue;
    const instrumenter = file.endsWith('.tsx') ? tsx : ts;
    const source = await readFile(file, 'utf8');
    try {
      instrumenter.instrumentSync(source, file);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Could not measure uncovered source file ${file}: ${message}`);
    }
    if (!instrumenter.fileCoverage) continue;
    const coverage = JSON.parse(JSON.stringify(instrumenter.fileCoverage));
    coverage.path = file;
    delete coverage.inputSourceMap;
    zeroHits(coverage);
    store[file] = coverage;
  }
}

export async function writePlaywrightSummary() {
  const rawDir = path.resolve('e2e-coverage/raw');
  let names;
  try {
    names = await readdir(rawDir);
  } catch {
    throw new Error(
      'Playwright coverage did not write a raw report. No extension context was closed.',
    );
  }
  const coverageFiles = names.filter((name) => name.endsWith('.coverage.json'));
  if (coverageFiles.length === 0) {
    throw new Error(
      'Playwright coverage did not write a raw report. No extension context was closed.',
    );
  }
  const store = {};
  for (const name of coverageFiles) {
    const parsed = JSON.parse(await readFile(path.join(rawDir, name), 'utf8'));
    mergeCoverage(store, parsed);
  }
  if (Object.keys(store).length === 0) {
    throw new Error(
      'Playwright coverage collected no source files. The instrumented extension did not report globalThis.__coverage__.',
    );
  }
  await addBaseline(store);
  const map = createCoverageMap(store);
  const lines = map.getCoverageSummary().toJSON().lines;
  if (
    typeof lines.pct !== 'number' ||
    !Number.isFinite(lines.pct) ||
    lines.total === 0 ||
    lines.covered === 0
  ) {
    throw new Error(`Playwright line coverage is not usable (${lines.covered}/${lines.total}).`);
  }
  const files = {};
  for (const file of [...map.files()].sort()) {
    files[path.relative(process.cwd(), file)] = {
      lines: map.fileCoverageFor(file).toSummary().toJSON().lines,
    };
  }
  const summary = { total: { lines }, files };
  await writeFile(
    path.resolve('e2e-coverage/coverage-summary.json'),
    `${JSON.stringify(summary, null, 2)}\n`,
  );
  const uncovered = Object.entries(files)
    .filter(([, value]) => value.lines.total > 0 && value.lines.covered === 0)
    .map(([file]) => file)
    .sort();
  console.log(
    `Playwright line coverage: ${Math.round(lines.pct)}% (${lines.covered}/${lines.total} lines).`,
  );
  if (uncovered.length > 0) console.log(`Uncovered source files: ${uncovered.join(', ')}`);
}
