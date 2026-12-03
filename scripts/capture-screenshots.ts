import { chromium, type Page } from 'playwright';
import fs from 'fs';

const BASE_URL = 'http://localhost:3847';
const OUT = '/opt/cursor/artifacts';

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const result = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  if (result.scrollWidth > result.innerWidth) {
    throw new Error(
      `[${label}] Horizontal overflow: scrollWidth=${result.scrollWidth} > innerWidth=${result.innerWidth}`,
    );
  }
  console.log(`[ok] ${label}: no horizontal overflow (${result.scrollWidth} <= ${result.innerWidth})`);
}

async function assertShareButtonFits(page: Page) {
  const check = await page.evaluate(() => {
    const modal = document.querySelector('[data-testid="share-modal"]') as HTMLElement | null;
    const button = document.querySelector('[data-testid="share-submit"]') as HTMLElement | null;
    if (!modal || !button) return { ok: false, reason: 'modal or button missing' };
    const modalRect = modal.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    const fits = buttonRect.right <= modalRect.right - 16;
    return {
      ok: fits,
      buttonRight: buttonRect.right,
      modalRight: modalRect.right,
      margin: modalRect.right - buttonRect.right,
      reason: fits ? '' : `button.right=${buttonRect.right} exceeds modal.right-16=${modalRect.right - 16}`,
    };
  });

  if (!check.ok) {
    throw new Error(`[share-modal] Overflow assertion failed: ${check.reason}`);
  }
  console.log(
    `[ok] Share button fits inside modal (margin ${check.margin?.toFixed(1)}px from right edge)`,
  );
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  console.log('Login as Alice…');
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Alice/i }).first().click();
  await page.getByRole('heading', { name: 'Documents' }).waitFor();
  await page.waitForTimeout(600);

  await assertNoHorizontalOverflow(page, 'dashboard');
  await page.screenshot({ path: `${OUT}/01-dashboard-owned-shared.png`, fullPage: false });
  console.log('Saved 01-dashboard-owned-shared.png');

  console.log('Open first document…');
  await page.locator('main button').filter({ hasText: /Q3 Product Roadmap|Meeting Notes|API Design/ }).first().click();
  await page.locator('.ProseMirror').waitFor();
  await page.waitForTimeout(500);

  console.log('Open Share modal…');
  await page.getByRole('button', { name: 'Share' }).click();
  await page.getByTestId('share-modal').waitFor();
  await page.waitForTimeout(300);

  await assertShareButtonFits(page);
  await assertNoHorizontalOverflow(page, 'editor+share-modal');
  await page.screenshot({ path: `${OUT}/02-editor-formatting-sharing.png`, fullPage: false });
  console.log('Saved 02-editor-formatting-sharing.png');

  await page.getByLabel('Close').click();
  await page.waitForTimeout(200);
  await page.getByLabel('Back').click();
  await page.getByRole('heading', { name: 'Documents' }).waitFor();
  await page.waitForTimeout(300);

  console.log('Open Import modal…');
  await page.getByRole('button', { name: 'Import' }).click();
  await page.getByRole('heading', { name: 'Import file' }).waitFor();
  await page.waitForTimeout(300);

  await assertNoHorizontalOverflow(page, 'import-modal');
  await page.screenshot({ path: `${OUT}/03-file-upload-import.png`, fullPage: false });
  console.log('Saved 03-file-upload-import.png');

  await browser.close();
  console.log('All screenshots captured with overflow assertions passing.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
