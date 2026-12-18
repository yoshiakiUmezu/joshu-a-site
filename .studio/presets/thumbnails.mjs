// Refresh the small previews when built-in examples change. No model or network.
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { chromiumOptions } from '../chromium.mjs';
import { samples, editPreset } from './model.mjs';

const directory = new URL('thumbs/', import.meta.url);
await mkdir(directory, { recursive:true });
const browser = await chromium.launch(await chromiumOptions());
try {
  const page = await browser.newPage({ viewport:{width:1280,height:800}, deviceScaleFactor:0.3,
    offline:true, reducedMotion:'reduce' });
  for (const { id } of samples) {
    await page.goto('data:text/html;charset=utf-8,' + encodeURIComponent(editPreset({ id }).html));
    await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].filter(i => i.loading !== 'lazy').map(i => i.decode())]));
    await page.screenshot({ path:fileURLToPath(new URL(id + '.jpg', directory)), quality:84, animations:'disabled' });
  }
} finally {
  await browser.close();
}
