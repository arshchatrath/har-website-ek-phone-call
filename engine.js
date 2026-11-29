// The call flow. One instance per call; phone (Twilio) and browser demo drive the same object.
// Outputs go through emit(): {type:'say', text, hi} | {type:'listen', listen, expect} | {type:'heard', text}
//   | {type:'log', text} | {type:'shot', img, url} | {type:'sms', to, body} | {type:'end'}
import { parseDigits, detectIntent, yesNo, isStop, wrapChoice, classify } from './nlu.js';

const sp = d => d.slice(-4).split('').join(' ');
const ROMAN_K = ['', 'ek', 'do', 'teen', 'chaar', 'paanch', 'chhah', 'saat', 'aath', 'nau', 'das'];
// ponytail: only whole thousands up to 10,000 become words; other amounts are read as digits.
const amountRoman = n => (n % 1000 === 0 && n / 1000 <= 10) ? `${ROMAN_K[n / 1000]} hazaar` : `${n}`;
const MONTH_HI = { January: 'जनवरी', February: 'फ़रवरी', March: 'मार्च', April: 'अप्रैल', May: 'मई', June: 'जून', July: 'जुलाई', August: 'अगस्त', September: 'सितंबर', October: 'अक्टूबर', November: 'नवंबर', December: 'दिसंबर' };

// [romanised text shown on screen, Devanagari text spoken by hi-IN voices]
export const P = {
  greet: ['Namaste. Aap PM-Kisan ki kist ya train ka PNR status check kar sakte hain. Bataiye, kya check karna hai?', 'नमस्ते। आप पीएम किसान की किस्त या ट्रेन का पीएनआर स्टेटस चेक कर सकते हैं। बताइए, क्या चेक करना है?'],
  whatCheck: ['Bataiye, kya check karna hai?', 'बताइए, क्या चेक करना है?'],
  intentSimple: ['Kisan ki kist, ya PNR? Bataiye.', 'किसान की किस्त, या पीएनआर? बताइए।'],
  unclear: ["Awaaz saaf nahi aayi. Sirf 'Kisan' ya 'PNR' boliye.", 'आवाज़ साफ़ नहीं आई। सिर्फ़ किसान या पीएनआर बोलिए।'],
  intentKeypad: ['Kisan ke liye 1, PNR ke liye 2 dabaiye.', 'किसान के लिए 1, पीएनआर के लिए 2 दबाइए।'],
  oos: ['Abhi main sirf PM-Kisan aur PNR check kar sakta hoon.', 'अभी मैं सिर्फ़ पीएम किसान और पीएनआर चेक कर सकता हूँ।'],
  askId: ['Apna das digit ka number ek-ek digit boliye, ya keypad se daaliye.', 'अपना दस डिजिट का नंबर एक-एक डिजिट बोलिए, या कीपैड से डालिए।'],
  askIdSimple: ['Das digit ka number boliye.', 'दस डिजिट का नंबर बोलिए।'],
  idUnclear: ['Awaaz saaf nahi aayi. Poora number dobara boliye.', 'आवाज़ साफ़ नहीं आई। पूरा नंबर दोबारा बोलिए।'],
  idKeypad: ['Keypad se das digit ka number daaliye.', 'कीपैड से दस डिजिट का नंबर डालिए।'],
  count: n => n < 10
    ? [`Mujhe sirf ${n} number mile. Poora number dobara boliye.`, `मुझे सिर्फ़ ${n} नंबर मिले। पूरा नंबर दोबारा बोलिए।`]
    : [`Mujhe ${n} number mile. Sirf das number boliye.`, `मुझे ${n} नंबर मिले। सिर्फ़ दस नंबर बोलिए।`],
  group: {
    0: ['Pehle teen number dobara boliye.', 'पहले तीन नंबर दोबारा बोलिए।'],
    3: ['Beech ke teen number dobara boliye.', 'बीच के तीन नंबर दोबारा बोलिए।'],
    6: ['Aakhri chaar number dobara boliye.', 'आखिरी चार नंबर दोबारा बोलिए।'],
  },
  confirm: d => [`Aakhri chaar number ${sp(d)}. Sahi hai? Haan ya na boliye.`, `आखिरी चार नंबर ${sp(d)}। सही है? हाँ या ना बोलिए।`],
  confirmSimple: ['Number sahi hai? Haan ya na boliye.', 'नंबर सही है? हाँ या ना बोलिए।'],
  yesNoKeypad: ['Haan ke liye 1, na ke liye 2 dabaiye.', 'हाँ के लिए 1, ना के लिए 2 दबाइए।'],
  checking: ['Theek hai, main status check kar raha hoon.', 'ठीक है, मैं स्टेटस चेक कर रहा हूँ।'],
  wait: ['Status check ho raha hai. Ek pal rukiyega.', 'स्टेटस चेक हो रहा है। एक पल रुकिएगा।'],
  slow: ['Website dheere chal rahi hai. Dobara koshish karun?', 'वेबसाइट धीरे चल रही है। दोबारा कोशिश करूँ?'],
  siteError: ['Website se jawaab nahi mila. Dobara koshish karun?', 'वेबसाइट से जवाब नहीं मिला। दोबारा कोशिश करूँ?'],
  retrySimple: ['Dobara koshish karun? Haan ya na boliye.', 'दोबारा कोशिश करूँ? हाँ या ना बोलिए।'],
  siteDown: ['Website abhi nahi chal rahi. Baad mein missed call dijiye. Namaste.', 'वेबसाइट अभी नहीं चल रही। बाद में मिस्ड कॉल दीजिए। नमस्ते।'],
  notFound: ['Is number ka record nahi mila. Number dobara bolna chahenge?', 'इस नंबर का रिकॉर्ड नहीं मिला। नंबर दोबारा बोलना चाहेंगे?'],
  notFoundSimple: ['Number dobara bolenge? Haan ya na boliye.', 'नंबर दोबारा बोलेंगे? हाँ या ना बोलिए।'],
  unknown: ['Website par saaf jawaab nahi mila.', 'वेबसाइट पर साफ़ जवाब नहीं मिला।'],
  wrap: ['Dobara sunaun, ya aapke number par SMS bhej doon?', 'दोबारा सुनाऊँ, या आपके नंबर पर एसएमएस भेज दूँ?'],
  wrapSimple: ['Dobara sunne ke liye 1, SMS ke liye 2 dabaiye.', 'दोबारा सुनने के लिए 1, एसएमएस के लिए 2 दबाइए।'],
  smsSent: ['SMS bhej diya hai.', 'एसएमएस भेज दिया है।'],
  more: ['Kuch aur check karna hai?', 'कुछ और चेक करना है?'],
  moreSimple: ['Aur kuch? Haan ya na boliye.', 'और कुछ? हाँ या ना बोलिए।'],
  bye: ['Dhanyavaad. Namaste.', 'धन्यवाद। नमस्ते।'],
  silenceBye: ['Baad mein missed call dijiye. Namaste.', 'बाद में मिस्ड कॉल दीजिए। नमस्ते।'],
  failBye: ['Maaf kijiye, baat samajh nahi aayi. Baad mein missed call dijiye. Namaste.', 'माफ़ कीजिए, बात समझ नहीं आई। बाद में मिस्ड कॉल दीजिए। नमस्ते।'],
  noSkill: ['Abhi yeh seva chalu nahi hai.', 'अभी यह सेवा चालू नहीं है।'],
  result(r) {
    switch (r.kind) {
      case 'paid': return [`Aapki PM-Kisan kist, ${amountRoman(r.amount)} rupaye, ${r.day} ${r.month} ko jama ho gayi thi.`,
        `आपकी पीएम किसान किस्त, ${r.amount} रुपये, ${r.day} ${MONTH_HI[r.month]} को जमा हो गई थी।`];
      case 'pending': return r.state ? ['Aapki kist abhi state ki jaanch mein hai.', 'आपकी किस्त अभी स्टेट की जाँच में है।']
        : ['Aapki kist abhi jaanch mein hai.', 'आपकी किस्त अभी जाँच में है।'];
      case 'waiting': return [`Aapka ticket waiting list mein hai. Aapka number ${r.n} hai.`, `आपका टिकट वेटिंग लिस्ट में है। आपका नंबर ${r.n} है।`];
      case 'confirmed': return [`Aapka ticket confirm hai. Coach ${r.coach}, berth number ${r.berth}.`, `आपका टिकट कन्फर्म है। कोच ${r.coach}, बर्थ नंबर ${r.berth}।`];
    }
  },
};
const KEYPAD = { intent: P.intentKeypad, id: P.idKeypad, wrap: P.wrapSimple };
const KEYPAD_AFTER = { intent: 2 };   // failures before switching to keypad; default 3

export class Call {
  constructor({ emit, skills, runSkill, sendSms, caller = '', timing = {} }) {
    Object.assign(this, { emit, skills, runSkill, sendSms, caller });
    this.timing = { waitMs: 5000, slowMs: 20000, ...timing };
    this.state = 'new';
    this.tok = 0;
    this.timers = [];
  }

  say(p) { this.emit({ type: 'say', text: p[0], hi: p[1] }); }
  listen(expect = this.expect) { this.expect = expect; this.emit({ type: 'listen', listen: true, expect, state: this.state }); }
  ask(state, prompt, simple, expect = 1) {
    if (state !== this.state) this.fails = 0;
    Object.assign(this, { state, prompt, simple });
    this.say(prompt);
    this.listen(expect);
  }
  end(p) {
    if (this.state === 'ended') return;
    this.clearTimers();
    this.tok++;
    this.say(p);
    this.state = 'ended';
    this.emit({ type: 'end' });
  }
  clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; }

  start() { this.silences = 0; this.ask('intent', P.greet, P.intentSimple); }

  input({ speech, dtmf, silence } = {}) {
    if (this.state === 'ended' || this.state === 'new') return;
    if (speech != null) this.emit({ type: 'heard', text: speech });
    if (dtmf != null) this.emit({ type: 'heard', text: `[keypad ${dtmf}]` });
    if (speech && isStop(speech)) return this.end(P.bye);
    if (this.state === 'lookup') return;                 // only "bas" interrupts a lookup
    if (silence) {
      if (++this.silences >= 2) return this.end(P.silenceBye);
      this.say(this.simple);
      return this.listen();
    }
    this.silences = 0;
    this['on_' + this.state]({ text: speech || '', dtmf: dtmf == null ? null : String(dtmf) });
  }

  fail(msg) {
    this.fails++;
    const kp = KEYPAD_AFTER[this.state] ?? 3;
    if (this.fails > kp) return this.end(P.failBye);
    this.say(this.fails === kp ? (KEYPAD[this.state] || P.yesNoKeypad) : msg);
    this.listen();
  }

  on_intent({ text, dtmf }) {
    const svc = dtmf === '1' ? 'kisan' : dtmf === '2' ? 'pnr' : dtmf ? null : detectIntent(text);
    if (svc === 'oos') { this.say(P.oos); this.say(P.whatCheck); return this.listen(1); }
    if (!svc) return this.fail(P.unclear);
    this.svc = svc;
    this.askId();
  }

  askId() { this.partial = null; this.ask('id', P.askId, P.askIdSimple, 10); }

  on_id({ text, dtmf }) {
    let seq = dtmf ? [...dtmf.replace(/\D/g, '')] : parseDigits(text);
    if (this.partial && !(seq.length === 10 && !seq.includes('?'))) {
      const { seq: base, from, to } = this.partial;
      if (seq.length !== to - from || seq.includes('?')) return this.fail(P.group[from]);
      base.splice(from, to - from, ...seq);
      seq = base;
    }
    this.partial = null;
    if (seq.includes('?') && seq.length === 10) {
      const groups = [[0, 3], [3, 6], [6, 10]].filter(([a, b]) => seq.slice(a, b).includes('?'));
      if (groups.length === 1) {
        const [from, to] = groups[0];
        this.partial = { seq, from, to };
        this.say(P.group[from]);
        return this.listen(to - from);
      }
    }
    const digits = seq.filter(c => c !== '?').join('');
    if (!digits.length || (seq.includes('?') && digits.length === 10)) return this.fail(P.idUnclear);
    if (digits.length !== 10) return this.fail(P.count(digits.length));
    this.id = digits;
    this.ask('confirm', P.confirm(digits), P.confirmSimple);
  }

  on_confirm({ text, dtmf }) {
    const a = yesNo(text, dtmf);
    if (a === 'yes') { this.retried = false; return this.lookup(); }
    if (a === 'no') return this.askId();
    this.fail(P.confirmSimple);
  }

  async lookup() {
    const skill = this.skills.active(this.svc);
    if (!skill) { this.say(P.noSkill); return this.ask('more', P.more, P.moreSimple); }
    this.state = 'lookup';
    this.say(P.checking);
    this.emit({ type: 'listen', listen: false, state: 'lookup' });
    this.emit({ type: 'log', text: `Skill "${skill.name}" chal raha hai (${this.svc}, ID ${this.id})` });
    const token = ++this.tok, abort = {};
    this.timers = [
      setTimeout(() => this.tok === token && this.say(P.wait), this.timing.waitMs),
      setTimeout(() => { if (this.tok !== token) return; this.tok++; abort.close?.(); this.slowOffer(P.slow); }, this.timing.slowMs),
    ];
    let res;
    try {
      res = await this.runSkill(skill.steps, this.id, {
        abort,
        onShot: (img, url) => this.tok === token && this.emit({ type: 'shot', img, url }),
        onStep: r => this.tok === token && this.emit({ type: 'log', text: `${r.ok ? '✓' : '✗'} ${r.action} "${r.target}"${r.error ? ' — ' + r.error : ''}` }),
      });
    } catch (e) { res = { ok: false, error: String(e?.message || e) }; }
    if (this.tok !== token || this.state === 'ended') return;   // timed out or caller hung up meanwhile
    this.clearTimers();
    this.tok++;
    if (!res.ok) { this.emit({ type: 'log', text: 'Lookup fail: ' + res.error }); return this.slowOffer(P.siteError); }
    this.emit({ type: 'log', text: 'Page se padha: ' + res.text });
    this.result = classify(res.text);
    this.speakResult();
  }

  slowOffer(p) {
    if (this.retried) return this.end(P.siteDown);
    this.retried = true;
    this.ask('retry', p, P.retrySimple);
  }
  on_retry({ text, dtmf }) {
    const a = yesNo(text, dtmf);
    if (a === 'yes') return this.lookup();
    if (a === 'no') return this.ask('more', P.more, P.moreSimple);
    this.fail(P.retrySimple);
  }

  speakResult() {
    const r = this.result;
    if (r.kind === 'notfound') return this.ask('notfound', P.notFound, P.notFoundSimple);
    if (r.kind === 'unknown') { this.say(P.unknown); return this.ask('more', P.more, P.moreSimple); }
    this.say(P.result(r));
    this.ask('wrap', P.wrap, P.wrapSimple);
  }
  on_notfound({ text, dtmf }) {
    const a = yesNo(text, dtmf);
    if (a === 'yes') return this.askId();
    if (a === 'no') return this.ask('more', P.more, P.moreSimple);
    this.fail(P.notFoundSimple);
  }

  on_wrap({ text, dtmf }) {
    const c = wrapChoice(text, dtmf);
    if (c === 'repeat') { this.say(P.result(this.result)); this.say(P.wrap); return this.listen(1); }
    if (c === 'sms') {
      this.sendSms?.(this.caller, `${P.result(this.result)[0]} (ID ${this.id}) - Har Website, Bas Ek Phone Call Door (demo)`);
      this.say(P.smsSent);
      return this.ask('more', P.more, P.moreSimple);
    }
    if (c === 'no') return this.ask('more', P.more, P.moreSimple);
    this.fail(P.wrapSimple);
  }

  on_more({ text, dtmf }) {
    const svc = dtmf ? null : detectIntent(text);
    if (svc === 'kisan' || svc === 'pnr') { this.svc = svc; return this.askId(); }
    const a = yesNo(text, dtmf);
    if (a === 'yes') return this.ask('intent', P.whatCheck, P.intentSimple);
    if (a === 'no') return this.end(P.bye);
    this.fail(P.moreSimple);
  }
}
