import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.setContent('<title>pw-ok</title><p>ready</p>');
console.log('playwright ok:', await page.title(), await page.textContent('p'), 'browser', browser.version());
await browser.close();
