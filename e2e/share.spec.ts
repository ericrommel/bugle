import { expect, test } from 'playwright/test';
import { closeExtension, extensionIdFrom, launchExtension } from './helpers';

test('a shared preset code imports from a link and keeps a separate name', async () => {
  const { context, userData } = await launchExtension();
  try {
    const extensionId = await extensionIdFrom(context);
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await page.evaluate(() => {
      const host = window as Window & { __bugleCopied?: string[] };
      host.__bugleCopied = [];
      const write = async (text: string) => {
        host.__bugleCopied?.push(text);
      };
      const clipboard = navigator.clipboard ?? { writeText: write };
      try {
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: { ...clipboard, writeText: write },
        });
      } catch {
        clipboard.writeText = write;
      }
    });
    await page.getByRole('button', { name: 'Presets', exact: true }).click();
    const gaming = page
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: 'Gaming session', exact: true }) });
    await gaming.getByRole('button', { name: 'More for Gaming session' }).click();
    await gaming.getByRole('menuitem', { name: 'Copy share code' }).click();
    await expect(gaming.getByRole('status')).toHaveText('Share code copied');
    const code = await page.evaluate(() => {
      const host = window as Window & { __bugleCopied?: string[] };
      return host.__bugleCopied?.[0] ?? '';
    });
    expect(code.startsWith('BUGLE1:')).toBe(true);

    const linked = await context.newPage();
    await linked.goto(
      `chrome-extension://${extensionId}/options.html#preset=${encodeURIComponent(code)}`,
    );
    await expect(linked.getByLabel('Share code or link')).toHaveValue(code);
    await expect(
      linked.getByText('Gaming session · 1 hour · 2 intervals Saves as Gaming session (Imported).'),
    ).toBeVisible();
    await expect(linked.getByRole('button', { name: 'Add preset' })).toBeEnabled();
    await expect(
      linked.getByRole('heading', { name: 'Gaming session (Imported)', exact: true }),
    ).toHaveCount(0);
    await linked.close();

    await page.getByText('Import a shared preset').click();
    await page
      .getByLabel('Share code or link')
      .fill(`https://example.com/bugle#preset=${encodeURIComponent(code)}`);
    await page.getByRole('button', { name: 'Check code' }).click();
    await expect(
      page.getByText('Gaming session · 1 hour · 2 intervals Saves as Gaming session (Imported).'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Add preset' }).click();
    await expect(
      page.getByRole('heading', { name: 'Gaming session (Imported)', exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Saved as Gaming session (Imported).')).toBeVisible();

    await gaming.getByRole('button', { name: 'More for Gaming session' }).click();
    await gaming.getByRole('menuitem', { name: 'Copy link' }).click();
    await expect(gaming.getByRole('status')).toHaveText('Link copied');
    const link = await page.evaluate(() => {
      const host = window as Window & { __bugleCopied?: string[] };
      return host.__bugleCopied?.at(-1) ?? '';
    });
    expect(link.startsWith(`chrome-extension://${extensionId}/options.html#preset=BUGLE1:`)).toBe(
      true,
    );
  } finally {
    await closeExtension(context, userData);
  }
});
