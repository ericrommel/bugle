export default async function teardown() {
  if (process.env.COVERAGE !== '1') return;
  const { writePlaywrightSummary } = await import('./coverage-data.mjs');
  await writePlaywrightSummary();
}
