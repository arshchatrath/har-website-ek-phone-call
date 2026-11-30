// Har Website, Bas Ek Phone Call Door — server.
// node server.js  ->  http://localhost:3000 (demo call), /operator (skill builder), /demo/ (fictional website)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Call, P } from './engine.js';
import { runSkill, warmBrowser } from './agent-browser.js';
import { parseWalkthrough, classify } from './nlu.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const BASE = `http://localhost:${PORT}`;                      // where the agent's browser finds the demo site
const settings = { siteDelayMs: 1500 };

// ---------- Skills (saved walkthroughs). The newest skill for a service is the one calls use. ----------
const SKILLS_FILE = process.env.SKILLS_FILE || path.join(ROOT, 'skills.json');
const ACTIONS = ['open', 'type', 'click', 'read'];
const SERVICES = ['kisan', 'pnr'];
export const skills = {
  list: JSON.parse(fs.readFileSync(fs.existsSync(SKILLS_FILE) ? SKILLS_FILE : path.join(ROOT, 'skills.json'), 'utf8')),
  active(service) { return this.list.findLast(s => s.service === service); },
  save(skill) {
    this.list = this.list.filter(s => s.name !== skill.name).concat(skill);
    fs.writeFileSync(SKILLS_FILE, JSON.stringify(this.list, null, 2));
  },
};
function cleanSteps(steps) {
  if (!Array.isArray(steps) || !steps.length || steps.length > 20) throw new Error('1 se 20 steps chahiye');
  return steps.map(s => ({
    action: ACTIONS.includes(s?.action) ? s.action : (() => { throw new Error(`Galat action: ${s?.action}`); })(),
    target: String(s.target ?? '').slice(0, 100),
    value: String(s.value ?? '').slice(0, 100),
  }));
}

// ---------- Fictional demo website (the "online service" the agent operates) ----------
const KISAN = { '1111111111': 'Paid — Rs 2,000 credited on 24 November.', '2222222222': 'Pending — awaiting state verification.' };
const PNR = { '4444444444': 'Confirmed — Coach S4, Berth 32.', '5555555555': 'Waiting List — WL 12.' };
const h = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const demoPage = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Demo Seva Portal</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#f4f1ea;color:#1d2a22}header{background:#1f5135;color:#fff;padding:14px 24px}header b{font-size:20px}
.demo{background:#ffd866;color:#3a2c00;padding:6px 24px;font-size:14px}main{max-width:640px;margin:24px auto;padding:0 24px}a{color:#1f5135;font-weight:600}
.card{background:#fff;border:1px solid #d8d2c4;border-radius:8px;padding:20px;margin:16px 0}label{display:block;font-weight:600;margin-bottom:6px}
input{font:inherit;padding:10px;border:1px solid #9a9486;border-radius:6px;width:min(100%,320px)}button{font:inherit;font-weight:600;padding:10px 18px;margin-top:12px;background:#1f5135;color:#fff;border:0;border-radius:6px;cursor:pointer}
section{border-left:4px solid #1f5135;background:#fff;padding:12px 16px;margin-top:16px}section h2{margin:0 0 4px;font-size:18px}</style></head>
<body><header><b>Demo Seva Portal</b></header><div class="demo">DEMO WEBSITE — fictional records only. Not a government website.</div><main>${body}</main></body></html>`;

function demoForm(res, { title, label, button, region, id, data, notFound }) {
  const valid = /^\d{10}$/.test(id || '');
  const result = id == null ? '' : `<section role="region" aria-label="${region}"><h2>${region}</h2><p>${
    !valid ? 'Please enter a valid 10-digit number.' : h(data[id] || notFound)}</p></section>`;
  const html = demoPage(title, `<p><a href="/demo/">&larr; Home</a></p><h1>${title}</h1><form class="card" method="get">
    <label for="f">${label}</label><input id="f" name="id" inputmode="numeric" maxlength="10" value="${h(id || '')}">
    <br><button type="submit">${button}</button></form>${result}`);
  setTimeout(() => send(res, 200, html, 'text/html; charset=utf-8'), id == null ? 0 : settings.siteDelayMs);
}

// ---------- helpers ----------
function send(res, code, body, type = 'application/json') {
  if (res.writableEnded) return;
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 200_000) { reject(new Error('Body too large')); req.destroy(); } });
    req.on('end', () => resolve(data));
  });
}
const json = async req => { try { return JSON.parse(await readBody(req) || '{}'); } catch { return {}; } };

// ---------- Browser demo calls (SSE out, POST in) ----------
const webCalls = new Map();
function startWebCall(req, res) {
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
  const id = crypto.randomUUID();
  const emit = evt => !res.destroyed && res.write(`data: ${JSON.stringify(evt)}\n\n`);
  const call = new Call({
    emit, skills, caller: 'demo phone',
    runSkill: (steps, cid, opts) => runSkill(steps, cid, { base: BASE, ...opts }),
    sendSms: (to, body) => emit({ type: 'sms', to, body }),
  });
  webCalls.set(id, call);
  emit({ type: 'hello', id });
  call.start();
  const beat = setInterval(() => !res.destroyed && res.write(':\n\n'), 2000);   // keeps proxies/tunnels from closing an idle stream
  req.on('close', () => { clearInterval(beat); call.end(P.bye); webCalls.delete(id); });
}

// ---------- Phone: Twilio (only when configured) ----------
const TW = process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_NUMBER && process.env.PUBLIC_URL
  ? { sid: process.env.TWILIO_ACCOUNT_SID, token: process.env.TWILIO_AUTH_TOKEN, from: process.env.TWILIO_NUMBER, base: process.env.PUBLIC_URL.replace(/\/$/, '') }
  : null;
const phoneCalls = new Map();       // CallSid -> { call, buf, listen, expect, ended }
const lastCallback = new Map();     // caller number -> time, so one missed call = one callback

function twilioValid(req, params) {
  const sig = String(req.headers['x-twilio-signature'] || '');
  const data = TW.base + req.url + Object.keys(params).sort().map(k => k + params[k]).join('');
  const want = crypto.createHmac('sha1', TW.token).update(data).digest('base64');
  return sig.length === want.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want));
}
async function twilioApi(resource, params) {
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TW.sid}/${resource}.json`, {
    method: 'POST',
    headers: { authorization: 'Basic ' + Buffer.from(`${TW.sid}:${TW.token}`).toString('base64'), 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  if (!r.ok) console.error('Twilio', resource, r.status, await r.text());
}
function twiml(s) {
  const says = s.buf.splice(0).flatMap(hi => hi.split(/(?<=[à¥¤?.])\s*/).filter(Boolean))
    .map(t => `<Say language="hi-IN" voice="Polly.Aditi"><prosody rate="85%">${h(t)}</prosody></Say>`).join('');
  if (s.ended) { phoneCalls.delete(s.sid); return `<Response>${says}<Hangup/></Response>`; }
  if (!s.listen) return `<Response>${says}<Pause length="1"/><Redirect method="POST">/twilio/poll</Redirect></Response>`;
  const keys = s.expect === 1 ? 'numDigits="1"' : 'finishOnKey="#"';
  return `<Response><Gather input="speech dtmf" language="hi-IN" bargeIn="true" timeout="6" speechTimeout="auto" ${keys} hints="kisan, PNR, haan, nahi" action="/twilio/input" method="POST">${says}</Gather><Redirect method="POST">/twilio/input?silence=1</Redirect></Response>`;
}
function phoneSession(sid, caller) {
  if (phoneCalls.has(sid)) return phoneCalls.get(sid);
  const s = { sid, buf: [], listen: false, expect: 1, ended: false };
  s.call = new Call({
    caller, skills,
    emit: e => {
      if (e.type === 'say') s.buf.push(e.hi);
      if (e.type === 'listen') Object.assign(s, { listen: e.listen, expect: e.expect });
      if (e.type === 'end') s.ended = true;
      if (e.type === 'log') console.log(`[${sid.slice(-6)}]`, e.text);
    },
    runSkill: (steps, id, opts) => runSkill(steps, id, { base: BASE, ...opts }),
    sendSms: (to, body) => twilioApi('Messages', { To: to, From: TW.from, Body: body }),
  });
  phoneCalls.set(sid, s);
  setTimeout(() => phoneCalls.delete(sid), 30 * 60_000).unref();
  s.call.start();
  return s;
}
async function twilioRoute(req, res, pathname) {
  if (!TW) return send(res, 404, { error: 'Telephony not configured' });
  const params = Object.fromEntries(new URLSearchParams(await readBody(req)));
  if (!twilioValid(req, params)) return send(res, 403, { error: 'Bad signature' });
  const xml = body => send(res, 200, `<?xml version="1.0" encoding="UTF-8"?>${body}`, 'text/xml');
  if (pathname === '/twilio/missed') {
    // A missed call: reject (caller pays nothing) and call back within seconds.
    const caller = params.From, now = Date.now();
    if (caller && now - (lastCallback.get(caller) || 0) > 60_000) {
      lastCallback.set(caller, now);
      setTimeout(() => twilioApi('Calls', { To: caller, From: TW.from, Url: TW.base + '/twilio/voice' }), 3000);
    }
    return xml('<Response><Reject reason="busy"/></Response>');
  }
  const s = phoneSession(params.CallSid, params.To);   // on our callback, To is the farmer
  if (pathname === '/twilio/input') {
    if (params.SpeechResult) s.call.input({ speech: params.SpeechResult });
    else if (params.Digits) s.call.input({ dtmf: params.Digits.replace(/#$/, '') });
    else s.call.input({ silence: true });
  }
  return xml(twiml(s));                                 // /twilio/voice and /twilio/poll just drain
}

// ---------- Router ----------
const STATIC = { '/': 'index.html', '/operator': 'operator.html', '/app.css': 'app.css' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8' };

export const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, BASE);
  const p = url.pathname;
  try {
    if (req.method === 'GET' && STATIC[p]) return send(res, 200, fs.readFileSync(path.join(ROOT, 'public', STATIC[p])), TYPES[path.extname(STATIC[p])]);
    if (p === '/demo/' || p === '/demo') return send(res, 200, demoPage('Home', `<h1>Demo Seva Portal</h1>
      <div class="card"><p><a href="/demo/kisan">Beneficiary Status</a> — kisan kist payment status</p><p><a href="/demo/pnr">PNR Status</a> — train ticket status</p></div>`), 'text/html; charset=utf-8');
    if (p === '/demo/kisan') return demoForm(res, { title: 'Beneficiary Status', label: 'Registration Number', button: 'Get Data', region: 'Payment Status', id: url.searchParams.get('id'), data: KISAN, notFound: 'No record found for this registration number.' });
    if (p === '/demo/pnr') return demoForm(res, { title: 'PNR Status', label: 'PNR Number', button: 'Get Status', region: 'Booking Status', id: url.searchParams.get('id'), data: PNR, notFound: 'No record found for this PNR.' });

    if (p === '/api/call/events') return startWebCall(req, res);
    if (p === '/api/call/input' && req.method === 'POST') {
      const call = webCalls.get(url.searchParams.get('id'));
      if (!call) return send(res, 404, { error: 'No such call' });
      const b = await json(req);
      call.input({
        speech: typeof b.speech === 'string' ? b.speech.slice(0, 500) : undefined,
        dtmf: typeof b.dtmf === 'string' ? b.dtmf.replace(/[^\d*#]/g, '').slice(0, 20) : undefined,
        silence: b.silence === true,
      });
      return send(res, 200, { ok: true });
    }

    if (p === '/api/skills' && req.method === 'GET') return send(res, 200, { skills: skills.list, active: Object.fromEntries(SERVICES.map(s => [s, skills.active(s)?.name])) });
    if (p === '/api/skills' && req.method === 'POST') {
      const b = await json(req);
      const name = String(b.name || '').trim().slice(0, 60);
      if (!name) return send(res, 400, { error: 'Skill ka naam chahiye' });
      if (!SERVICES.includes(b.service)) return send(res, 400, { error: 'Service kisan ya pnr honi chahiye' });
      try { skills.save({ name, service: b.service, steps: cleanSteps(b.steps), savedAt: new Date().toISOString() }); }
      catch (e) { return send(res, 400, { error: e.message }); }
      return send(res, 200, { ok: true });
    }
    if (p === '/api/parse' && req.method === 'POST') return send(res, 200, { steps: parseWalkthrough((await json(req)).text) });
    if (p === '/api/test' && req.method === 'POST') {
      const b = await json(req);
      let steps;
      try { steps = cleanSteps(b.steps); } catch (e) { return send(res, 400, { error: e.message }); }
      let shot = null;
      const r = await runSkill(steps, String(b.id || '').replace(/\D/g, '').slice(0, 10), { base: BASE, onShot: img => { shot = img; } });
      const result = r.ok ? classify(r.text) : null;
      const spoken = result && (result.kind === 'notfound' ? P.notFound[0] : result.kind === 'unknown' ? P.unknown[0] : P.result(result)[0]);
      return send(res, 200, { ...r, result, spoken, shot });
    }
    if (p === '/api/settings') {
      if (req.method === 'POST') { const d = Number((await json(req)).siteDelayMs); if (d >= 0 && d <= 60000) settings.siteDelayMs = d; }
      return send(res, 200, { ...settings, telephony: !!TW, number: TW?.from || null });
    }
    if (p.startsWith('/twilio/') && req.method === 'POST') return twilioRoute(req, res, p);
    send(res, 404, { error: 'Not found' });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: 'Server error' });
  }
});

export const ready = warmBrowser();      // launch the agent's browser now, not on the first call
server.listen(PORT, () => console.log(`Ready: ${BASE}  (operator: ${BASE}/operator, telephony: ${TW ? 'on ' + TW.from : 'off'})`));
