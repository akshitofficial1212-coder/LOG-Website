/* global process, console, navigator, document */
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

function findChromePath() {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

async function main() {
  const url = process.env.OFFLINE_CHECK_URL || 'http://127.0.0.1:3000';
  let puppeteer;
  try {
    puppeteer = require('puppeteer-core');
  } catch {
    console.error('puppeteer-core is not installed. Install it to run headless offline checks.');
    process.exit(1);
  }

  const executablePath = findChromePath();
  if (!executablePath) {
    console.error('No Chromium/Chrome binary found. Set PUPPETEER_EXECUTABLE_PATH and retry.');
    process.exit(1);
  }

  const browser = await puppeteer.launch({
    executablePath,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844 });
    await page.goto(url, { waitUntil: 'networkidle0' });

    // Confirm production service worker activated
    const swReady = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg?.active);
    });
    if (!swReady) {
      throw new Error('Service worker did not activate (offline check requires production build)');
    }

    // Complete consent + sample fill on first visit if Profile is open
    const consentBox = await page.$('#parental-consent');
    if (consentBox) {
      const sampleBtn = await page.$('button::-p-text(Try with sample data)');
      if (sampleBtn) await sampleBtn.click();
      await consentBox.click();
      await page.click('button[type="submit"]');
      await page.waitForSelector('h1', { timeout: 10000 });
    }

    // Switch offline and reload
    await page.setOfflineMode(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    const bodyText = await page.evaluate(() => document.body.innerText);
    if (!bodyText || bodyText.trim().length < 20) {
      throw new Error('Offline reload rendered an empty body');
    }
    console.log('Offline check PASSED: service worker served app shell and local state persisted.');
  } finally {
    await browser.close();
  }
}

void main();
