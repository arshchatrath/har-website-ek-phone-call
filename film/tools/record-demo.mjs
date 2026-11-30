// Records one continuous full-screen take of the real app for the film's "LIVE DEMO" section:
// call page (demo call with ID 1111111111, agent's cloud browser panel, result, SMS), then a short /operator pass.
// Needs the app running: PORT=3001 SKILLS_FILE=<temp copy> node server.js
// Usage: node film/tools/record-demo.mjs [outDir]   → <outDir>/demo.webm (1600x900)
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const out = path.resolve(process.argv[2] || 'film/app');
fs.mkdirSync(out, { recursive: true });
const APP = process.env.APP || 'http://localhost:3001';
const browser = await chromium.launch(process.env.BROWSER === 'chromium' ? {} : { channel: process.env.BROWSER || 'msedge' });
const size = { width: 1600, height: 900 };   // upscaled to 1920x1080 when spliced, so text reads larger
const ctx = await browser.newContext({ viewport: size, recordVideo: { dir: out, size } });
// Keep the page itself at the top so the call panel and the agent's browser view stay on screen; lists still scroll to their newest line.
await ctx.addInitScript(() => { Element.prototype.scrollIntoView = function () { const p = this.parentElement; if (p) p.scrollTop = p.scrollHeight; }; });
const page = await ctx.newPage();
const t0 = Date.now(), mark = m => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(5), m);   // timings for the caption cues in splice-demo.sh
const pause = ms => new Promise(r => setTimeout(r, ms));
const until = re => page.waitForFunction(r => new RegExp(r).test(document.querySelector('#transcript').innerText), re, { timeout: 40000 });
const typeSay = async text => { await page.click('#say'); await page.keyboard.type(text, { delay: 45 }); await pause(250); await page.click('#say-btn'); };

await page.goto(APP + '/');
await pause(1000);
await page.click('#call');
await until('Namaste'); mark('greeting');
await pause(1500);
await typeSay('Hamaar kist aail ba ki na?');
await until('das digit'); mark('asks for ID');
await pause(800);
for (const k of '1111111111') { await page.click(`#keypad button:text-is("${k}")`); await pause(150); }
await page.evaluate(() => scrollTo(0, 0));
await until('Sahi hai'); mark('ID read back');
await pause(1200);
await typeSay('theek ba');
await until('jama ho gayi'); mark('result spoken');
await pause(3000);
await typeSay('haan, SMS bhej do');
await page.waitForSelector('#sms:not([hidden])'); mark('SMS');
await page.evaluate(() => scrollTo(0, document.body.scrollHeight));   // show the simulated SMS
await pause(3000);

await page.goto(APP + '/operator'); mark('operator');
await page.fill('#dict', '');
await pause(500);
await page.click('#dict');
await page.keyboard.type('PNR Status kholo, PNR Number daalo, Get Status dabao, aur Booking Status padho.', { delay: 18 });
await page.click('#parse'); mark('parsed');
await pause(1500);
await page.fill('#sample', '5555555555');
await page.click('#test');
await page.evaluate(() => scrollTo(0, 0));   // back up to the test browser view
await page.waitForSelector('.result', { timeout: 40000 }); mark('test result');
await pause(3000);

mark('end');
const v = page.video();
await ctx.close();
fs.renameSync(await v.path(), path.join(out, 'demo.webm'));
await browser.close();
console.log('recorded', path.join(out, 'demo.webm'));
