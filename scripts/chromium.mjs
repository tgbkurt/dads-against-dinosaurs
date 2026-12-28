// Playwright's Chromium for the test scripts. Set PLAYWRIGHT_BROWSERS_PATH if the browsers are not in
// Playwright's default place; a `playwright-browsers` folder next to the project is found by itself.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const beside = fileURLToPath(new URL('../../playwright-browsers', import.meta.url));
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(beside)) process.env.PLAYWRIGHT_BROWSERS_PATH = beside;
export const { chromium } = await import('playwright');
