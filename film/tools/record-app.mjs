// Records the real app (browser demo call + operator page) for the laptop screens in the film.
// Needs the app running: PORT=3001 SKILLS_FILE=<temp copy> node server.js
// Usage: node film/tools/record-app.mjs <outDir>   → <outDir>/call.webm, <outDir>/operator.webm
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const out = path.resolve(process.argv[2] || 'film/app');
fs.mkdirSync(out, { recursive: true });
const APP = process.env.APP || 'http://localhost:3001';
const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
const size = { width: 1280, height: 720 };
const pause = ms => new Promise(r => setTimeout(r, ms));

async function take(name, fn) {
  const ctx = await browser.newContext({ viewport: size, recordVideo: { dir: out, size } });
  const page = await ctx.newPage();
  await fn(page);
  const v = page.video();
  await ctx.close();
  fs.renameSync(await v.path(), path.join(out, name + '.webm'));
}
const until = (page, re) => page.waitForFunction(r => new RegExp(r).test(document.querySelector('#transcript').innerText), re, { timeout: 40000 });
async function typeSay(page, text) { await page.click('#say'); await page.keyboard.type(text, { delay: 55 }); await pause(300); await page.click('#say-btn'); }

await take('call', async page => {
  await page.goto(APP + '/');
  await pause(1200);
  await page.click('#call');
  await until(page, 'Namaste');
  await pause(2500);
  await typeSay(page, 'Hamaar kist aail ba ki na?');
  await until(page, 'das digit');
  await pause(1500);
  for (const k of '1111111111') { await page.click(`#keypad button:text-is("${k}")`); await pause(230); }
  await until(page, 'Sahi hai');
  await pause(2200);
  await typeSay(page, 'theek ba');
  await until(page, 'jama ho gayi');
  await pause(2500);
  await typeSay(page, 'haan, SMS bhej do');
  await page.waitForSelector('#sms:not([hidden])');
  await pause(3000);
});

await take('operator', async page => {
  await page.goto(APP + '/operator');
  await page.fill('#dict', '');
  await pause(800);
  await page.click('#dict');
  await page.keyboard.type('PNR Status kholo, PNR Number daalo, Get Status dabao, aur Booking Status padho.', { delay: 28 });
  await pause(600);
  await page.click('#parse');
  await pause(1500);
  await page.fill('#sample', '5555555555');
  await page.click('#test');
  await page.waitForSelector('.result', { timeout: 40000 });
  await pause(2500);
  await page.fill('#name', 'PNR status (dictated)');
  await page.selectOption('#service', 'pnr');
  await pause(600);
  await page.click('#save');
  await pause(2500);
});
await browser.close();
console.log('recorded', fs.readdirSync(out).join(', '));
