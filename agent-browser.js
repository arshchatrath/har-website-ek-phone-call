// Runs a skill's steps in a real browser and returns the text read from the page.
// BROWSER=msedge (default) | firefox | chrome | chromium. CDP_URL=wss://... connects to a hosted cloud browser instead.
import { chromium, firefox } from 'playwright';

let browserP;
function getBrowser() {
  browserP ??= (process.env.CDP_URL ? chromium.connectOverCDP(process.env.CDP_URL)
    : process.env.BROWSER === 'firefox' ? firefox.launch()
    : chromium.launch(process.env.BROWSER === 'chromium' ? {} : { channel: process.env.BROWSER || 'msedge' }))
    .catch(e => { browserP = null; throw e; });
  return browserP;
}
export const warmBrowser = () => getBrowser().then(() => true, e => { console.error('Browser launch failed:', e.message.split('\n')[0]); return false; });
export const closeBrowser = async () => { if (browserP) (await browserP).close(); browserP = null; };

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const short = e => String(e?.message || e).split('\n')[0].replace(/^\w+\.\w+: /, '').slice(0, 160);

// steps: [{action:'open'|'type'|'click'|'read', target, value}]  value may contain {id}
// opts: { base, onStep(result), onShot(dataUrl, url), abort: {} (gets .close()) }
export async function runSkill(steps, id, { base, onStep, onShot, abort = {}, stepTimeout = 30000 } = {}) {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 960, height: 640 } });
  abort.close = () => ctx.close().catch(() => {});
  const page = await ctx.newPage();
  page.setDefaultTimeout(stepTimeout);
  const shot = async () => {
    if (onShot) try { onShot('data:image/jpeg;base64,' + (await page.screenshot({ type: 'jpeg', quality: 60 })).toString('base64'), page.url()); } catch {}
  };
  const results = [];
  let text = '';
  try {
    for (const [i, s] of steps.entries()) {
      const r = { i, ...s, ok: false };
      try {
        const target = String(s.target || '').trim();
        if (!target) throw new Error('Target khaali hai');
        const name = new RegExp(esc(target), 'i');
        if (s.action === 'open') {
          if (/^(https?:\/\/|\/)/.test(target)) await page.goto(new URL(target, base).href);
          else {
            if (page.url() === 'about:blank') await page.goto(base + '/demo/');
            await page.getByRole('link', { name }).first().click();
            await page.waitForLoadState();
          }
        } else if (s.action === 'type') {
          await page.getByLabel(name).or(page.getByPlaceholder(name)).first().fill(String(s.value || '').replaceAll('{id}', id));
        } else if (s.action === 'click') {
          await page.getByRole('button', { name }).or(page.getByRole('link', { name })).first().click();
          await page.waitForLoadState();
        } else if (s.action === 'read') {
          text = (await page.getByRole('region', { name }).or(page.getByText(name).locator('xpath=..')).first().innerText()).trim();
          r.detail = text;
        } else throw new Error(`Action "${s.action}" samajh nahi aaya (open, type, click, read)`);
        r.ok = true;
      } catch (e) {
        r.error = short(e);
      }
      results.push(r);
      onStep?.(r);
      await shot();
      if (!r.ok) return { ok: false, results, text, error: `Step ${i + 1}: ${r.error}` };
    }
    if (!steps.some(s => s.action === 'read')) return { ok: false, results, text, error: 'Skill mein koi "read" step nahi hai' };
    return { ok: true, results, text };
  } finally {
    await ctx.close().catch(() => {});
  }
}
