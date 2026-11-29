// End-to-end self-check: real engine + real browser + real demo site. Run: node test.js
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpSkills = path.join(os.tmpdir(), `skills-test-${process.pid}.json`);
fs.copyFileSync(new URL('./skills.json', import.meta.url), tmpSkills);
process.env.PORT = '3999';
process.env.SKILLS_FILE = tmpSkills;
const { server, skills, ready } = await import('./server.js');
assert(await ready, 'agent browser launched');
const { Call, P } = await import('./engine.js');
const { runSkill, closeBrowser } = await import('./agent-browser.js');
const { parseDigits, detectIntent, yesNo, parseWalkthrough, isStop } = await import('./nlu.js');
const BASE = 'http://localhost:3999';

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('  ok', name); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- language ----
console.log('Language');
check('"ek do three four" = 1234', () => assert.equal(parseDigits('ek do three four').join(''), '1234'));
check('Devanagari mix = 1234', () => assert.equal(parseDigits('एक दो थ्री फोर').join(''), '1234'));
check('double / triple', () => assert.equal(parseDigits('double five triple 3 nau').join(''), '553339'));
check('chatter before digits ignored', () => assert.equal(parseDigits('mera number hai 98765 43210').join(''), '9876543210'));
for (const s of ['PM-Kisan ka paisa aaya kya?', 'kist', 'Kisan', 'Hamaar kist aail ba ki na?', 'पीएम किसान का पैसा आया क्या'])
  check(`kisan: ${s}`, () => assert.equal(detectIntent(s), 'kisan'));
for (const s of ['mera PNR status batao', 'PNR', 'ticket', 'seat confirm hua?', 'पी एन आर'])
  check(`pnr: ${s}`, () => assert.equal(detectIntent(s), 'pnr'));
check('out of scope: bijli bill', () => assert.equal(detectIntent('bijli bill batao'), 'oos'));
for (const s of ['haan', 'haan ji', 'ji', 'theek ba', 'sahi hai', 'हाँ जी']) check(`yes: ${s}`, () => assert.equal(yesNo(s), 'yes'));
for (const s of ['na', 'nahi', 'naikhe', 'galat', 'sahi nahi hai']) check(`no: ${s}`, () => assert.equal(yesNo(s), 'no'));
check('keypad 1/2', () => { assert.equal(yesNo('', '1'), 'yes'); assert.equal(yesNo('', '2'), 'no'); });
check('stop words', () => { assert(isStop('bas')); assert(isStop('band karo')); assert(!isStop('PNR batao')); });
check('dictation -> steps', () => assert.deepEqual(
  parseWalkthrough('Beneficiary Status kholo, registration number daalo, Get Data dabao, aur payment status padho.'),
  [{ action: 'open', target: 'Beneficiary Status', value: '' }, { action: 'type', target: 'registration number', value: '{id}' },
   { action: 'click', target: 'Get Data', value: '' }, { action: 'read', target: 'payment status', value: '' }]));

// ---- calls ----
function newCall(timing) {
  const log = [];
  const call = new Call({
    skills, caller: 'test', timing,
    emit: e => log.push(e),
    runSkill: (steps, id, opts) => runSkill(steps, id, { base: BASE, ...opts }),
    sendSms: (to, body) => log.push({ type: 'sms', body }),
  });
  call.start();
  const said = () => log.filter(e => e.type === 'say').map(e => e.text);
  return { call, log, said, async send(input) { call.input(input); await sleep(20); while (call.state === 'lookup') await sleep(100); } };
}
const RESULT = {
  1111111111: 'Aapki PM-Kisan kist, do hazaar rupaye, 24 November ko jama ho gayi thi.',
  2222222222: 'Aapki kist abhi state ki jaanch mein hai.',
  3333333333: P.notFound[0],
  4444444444: 'Aapka ticket confirm hai. Coach S4, berth number 32.',
  5555555555: 'Aapka ticket waiting list mein hai. Aapka number 12 hai.',
  6666666666: P.notFound[0],
};
const WORDS = { 1: 'ek', 2: 'two', 3: 'teen', 4: 'four', 5: 'paanch', 6: 'six' };   // Hindi and English mixed

console.log('Six demo IDs by voice and by keypad');
for (const id of Object.keys(RESULT)) {
  const svc = id < '4' ? 'kisan' : 'pnr';
  const v = newCall();
  await v.send({ speech: svc === 'kisan' ? 'Hamaar kist aail ba ki na?' : 'mera PNR status batao' });
  await v.send({ speech: id.split('').map(d => WORDS[d]).join(' ') });
  assert.equal(v.said().at(-1), P.confirm(id)[0]);
  await v.send({ speech: 'haan ji' });
  check(`voice  ${id}`, () => assert(v.said().includes(RESULT[id]), v.said().join(' | ')));
  const k = newCall();
  await k.send({ dtmf: svc === 'kisan' ? '1' : '2' });
  await k.send({ dtmf: id });
  await k.send({ dtmf: '1' });
  check(`keypad ${id}`, () => assert(k.said().includes(RESULT[id]), k.said().join(' | ')));
  assert(k.log.some(e => e.type === 'shot'), 'browser screenshots streamed');
}

console.log('Recovery');
{
  const c = newCall();
  await c.send({ speech: 'kisan' });
  await c.send({ speech: 'ek ek ek ek ek ek ek ek ek' });
  check('9 digits -> asks again', () => assert.equal(c.said().at(-1), 'Mujhe sirf 9 number mile. Poora number dobara boliye.'));
  await c.send({ speech: 'ek ek ek ek ek ek hmm ek ek ek' });
  check('unclear group -> asks only last four', () => assert.equal(c.said().at(-1), 'Aakhri chaar number dobara boliye.'));
  await c.send({ speech: 'ek ek ek ek' });
  check('group merged -> confirm', () => assert.equal(c.said().at(-1), P.confirm('1111111111')[0]));
  await c.send({ speech: 'naikhe' });
  check('no -> whole number again', () => assert.equal(c.said().at(-1), P.askId[0]));
  await c.send({ speech: 'ek ek ek ek ek ek ek ek ek ek' });
  await c.send({ dtmf: '1' });
  await c.send({ speech: 'haan SMS bhej do' });
  check('SMS only after yes', () => assert(c.log.some(e => e.type === 'sms' && e.body.includes('do hazaar'))));
  await c.send({ speech: 'nahi' });
  check('ends with Dhanyavaad', () => { assert.equal(c.said().at(-1), P.bye[0]); assert.equal(c.call.state, 'ended'); });
}
{
  const c = newCall();
  await c.send({ speech: 'hmm' });
  await c.send({ speech: 'kuch' });
  check('two unclear -> keypad', () => assert.deepEqual(c.said().slice(-2), [P.unclear[0], P.intentKeypad[0]]));
  await c.send({ speech: 'abc' });
  check('third fail -> polite end', () => assert.equal(c.call.state, 'ended'));
}
{
  const c = newCall();
  await c.send({ speech: 'bijli bill' });
  check('out of scope -> back to step 1', () => assert.deepEqual(c.said().slice(-2), [P.oos[0], P.whatCheck[0]]));
  await c.send({ silence: true });
  check('silence -> simpler question', () => assert.equal(c.said().at(-1), P.intentSimple[0]));
  await c.send({ silence: true });
  check('second silence -> end', () => { assert.equal(c.said().at(-1), P.silenceBye[0]); assert.equal(c.call.state, 'ended'); });
}
{
  const c = newCall();
  await c.send({ speech: 'PNR' });
  await c.send({ speech: 'bas, band karo' });
  check('"bas" ends politely', () => { assert.equal(c.said().at(-1), P.bye[0]); assert.equal(c.call.state, 'ended'); });
}

console.log('Operator skill used by the next call');
{
  const steps = parseWalkthrough('PNR Status kholo, PNR Number daalo, Get Status dabao, aur Booking Status padho');
  const t = await runSkill(steps, '5555555555', { base: BASE });
  check('dictated skill passes test run', () => assert(t.ok && t.results.every(r => r.ok), JSON.stringify(t)));
  skills.save({ name: 'PNR dictated', service: 'pnr', steps, savedAt: new Date().toISOString() });
  const c = newCall();
  await c.send({ dtmf: '2' });
  await c.send({ speech: 'paanch paanch paanch paanch paanch paanch paanch paanch paanch paanch' });
  await c.send({ speech: 'ji' });
  check('call runs the new skill', () => assert(c.log.some(e => e.type === 'log' && e.text.includes('PNR dictated'))));
  check('new skill gives correct result', () => assert(c.said().includes(RESULT[5555555555])));
  const bad = await runSkill([{ action: 'open', target: 'PNR Status' }, { action: 'click', target: 'Nonexistent Button' }], '1', { base: BASE, stepTimeout: 1500 });
  check('broken step reported as failed', () => assert(!bad.ok && bad.results[0].ok && !bad.results[1].ok));
}

console.log('Slow website');
{
  await fetch(BASE + '/api/settings', { method: 'POST', body: JSON.stringify({ siteDelayMs: 4000 }) });
  const c = newCall({ waitMs: 1000, slowMs: 2500 });
  await c.send({ dtmf: '1' });
  await c.send({ dtmf: '1111111111' });
  await c.send({ dtmf: '1' });
  check('"ek pal rukiyega" then retry offer', () => assert.deepEqual(c.said().slice(-2), [P.wait[0], P.slow[0]]));
  await fetch(BASE + '/api/settings', { method: 'POST', body: JSON.stringify({ siteDelayMs: 300 }) });
  await c.send({ speech: 'haan' });
  check('retry succeeds', () => assert(c.said().includes(RESULT[1111111111])));
}

console.log(`\nALL ${passed} CHECKS PASSED`);
await closeBrowser();
server.close();
fs.rmSync(tmpSkills, { force: true });
