// Language understanding for Hindi / Hinglish / Bhojpuri callers.
// Works on romanised text, Devanagari (what hi-IN speech recognisers return) and digits.

export function norm(s) {
  return String(s ?? '').toLowerCase()
    .replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x966))   // Devanagari digits
    .replace(/़/g, '').replace(/ँ/g, 'ं')          // drop nukta, chandrabindu -> anusvara
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ').trim();
}
export const tokens = s => norm(s).split(' ').filter(Boolean);
const set = (...words) => new Set(words.map(norm));

const DIGIT_WORDS = {
  0: 'zero shunya sunya shoonya sifar शून्य जीरो सिफर',
  1: 'one ek ekk एक वन',
  2: 'two do du दो दु टू',
  3: 'three teen tin तीन थ्री',
  4: 'four char chaar चार फोर',
  5: 'five paanch panch paach पांच पाच फाइव फाईव',
  6: 'six chhah chhe chhai che chah chheh chhav chhau छह छः छे छै छव सिक्स',
  7: 'seven saat sat सात सेवन',
  8: 'eight aath ath आठ एट ऐट',
  9: 'nine nau नौ नाइन नाईन',
};
const DIGIT = new Map();
for (const [d, words] of Object.entries(DIGIT_WORDS)) for (const w of words.split(' ')) DIGIT.set(norm(w), d);
const MULT = new Map([['double', 2], ['dabal', 2], ['dubal', 2], ['डबल', 2], ['triple', 3], ['tripal', 3], ['ट्रिपल', 3]]);
const FILLER = set('mera', 'meraa', 'hamaar', 'hamar', 'hamra', 'humara', 'number', 'nambar', 'no', 'hai', 'ba', 'ji',
  'ka', 'ki', 'ke', 'ye', 'yeh', 'pnr', 'registration', 'aur', 'phir', 'fir', 'and', 'then', 'is', 'my',
  'मेरा', 'हमार', 'हमारा', 'नंबर', 'नम्बर', 'है', 'बा', 'जी', 'का', 'की', 'के', 'ये', 'यह', 'और', 'फिर', 'पीएनआर', 'रजिस्ट्रेशन');

// Returns an array of '0'-'9' and '?' (an unclear word that sits among the digits).
export function parseDigits(text) {
  const out = [];
  let mult = 1;
  for (const t of tokens(text)) {
    if (/^\d+$/.test(t)) { out.push(...t[0].repeat(mult), ...t.slice(1)); mult = 1; continue; }
    if (DIGIT.has(t)) { out.push(...DIGIT.get(t).repeat(mult)); mult = 1; continue; }
    if (MULT.has(t)) { mult = MULT.get(t); continue; }
    if (FILLER.has(t)) continue;
    if (out.length) { out.push('?'); mult = 1; }   // leading chatter ("mera number hai") is ignored
  }
  return out;
}

const KISAN = ['kisan', 'kisaan', 'kishan', 'kist', 'kisht', 'qist', 'paisa', 'paise', 'kisht', 'किसान', 'किशान', 'किस्त', 'किश्त', 'पैसा', 'पैसे'].map(norm);
const PNR = ['pnr', 'ticket', 'tikat', 'tiket', 'seat', 'train', 'berth', 'rail', 'टिकट', 'टिकिट', 'सीट', 'ट्रेन', 'पीएनआर', 'बर्थ', 'रेल'].map(norm);
const OOS = set('bijli', 'bill', 'ration', 'gas', 'pension', 'aadhaar', 'aadhar', 'recharge', 'bank', 'balance', 'loan',
  'बिजली', 'बिल', 'राशन', 'गैस', 'पेंशन', 'आधार', 'रिचार्ज', 'बैंक', 'बैलेंस', 'लोन');

export function detectIntent(text) {
  const t = tokens(text), joined = t.join('');
  const kisan = t.some(w => KISAN.some(k => w.startsWith(k)));
  const pnr = t.some(w => PNR.some(k => w.startsWith(k))) || joined.includes('pnr') || joined.includes('पीएनआर');
  if (kisan !== pnr) return kisan ? 'kisan' : 'pnr';
  if (!kisan && t.some(w => OOS.has(w))) return 'oos';
  return null;
}

const YES = set('haan', 'han', 'ha', 'haa', 'haanji', 'hanji', 'ji', 'jee', 'theek', 'thik', 'teek', 'sahi', 'yes', 'ok', 'okay', 'bilkul', 'kariye', 'karo', 'kijiye',
  'हां', 'हा', 'जी', 'ठीक', 'सही', 'ओके', 'यस', 'बिलकुल', 'बिल्कुल', 'करो', 'करिए', 'कीजिए');
const NO = set('na', 'naa', 'nahi', 'nahin', 'nhi', 'nai', 'naikhe', 'naikhi', 'galat', 'no', 'nope', 'mat',
  'ना', 'नहीं', 'नही', 'नइखे', 'नईखे', 'गलत', 'नो', 'मत');

export function yesNo(text, dtmf) {
  if (dtmf === '1') return 'yes';
  if (dtmf === '2') return 'no';
  const t = tokens(text);
  if (t.some(w => NO.has(w))) return 'no';          // "sahi nahi hai" is a no
  if (t.some(w => YES.has(w))) return 'yes';
  return null;
}

export function isStop(text) {
  const n = norm(text);
  return /(^| )(bas|बस)( |$)/.test(n) || /band (karo|kar|kariye|kijiye)|बंद (करो|कर|करिए|कीजिए)/.test(n);
}

const REPEAT = set('dobara', 'dubara', 'phir', 'fir', 'sunao', 'sunaiye', 'sunaaiye', 'repeat', 'again', 'दोबारा', 'दुबारा', 'फिर', 'सुनाओ', 'सुनाइए', 'सुनाईये');
const SMS = set('sms', 'message', 'msg', 'massage', 'bhej', 'bhejo', 'bhejiye', 'एसएमएस', 'मैसेज', 'मेसेज', 'भेज', 'भेजो', 'भेजिए');
export function wrapChoice(text, dtmf) {
  if (dtmf === '1') return 'repeat';
  if (dtmf === '2') return 'sms';
  const t = tokens(text);
  if (t.some(w => NO.has(w))) return 'no';
  if (t.some(w => SMS.has(w))) return 'sms';
  if (t.some(w => REPEAT.has(w))) return 'repeat';
  if (t.some(w => YES.has(w))) return 'sms';        // "haan" to "...SMS bhej doon?" is a yes to the SMS
  return null;
}

// --- Reading the page text. Every field must come from the page or the result is 'unknown'. ---
const MONTHS = 'january february march april may june july august september october november december'.split(' ');
export function classify(pageText) {
  const t = String(pageText ?? '').replace(/\s+/g, ' ');
  let m;
  if (/no record|not found/i.test(t)) return { kind: 'notfound' };
  if (/waiting list|\bWL\s*\d/i.test(t)) {
    m = t.match(/(?:\bWL|waiting list(?: number| no\.?)?)\s*[-—:#]?\s*(\d+)/i);
    return m ? { kind: 'waiting', n: m[1] } : { kind: 'unknown' };
  }
  if (/confirmed/i.test(t)) {
    const coach = t.match(/coach\s*[-:]?\s*([A-Z]{1,2}\d{1,2})/i), berth = t.match(/berth\s*[-:]?\s*(\d+)/i);
    return coach && berth ? { kind: 'confirmed', coach: coach[1].toUpperCase(), berth: berth[1] } : { kind: 'unknown' };
  }
  if (/paid|credited/i.test(t)) {
    const amt = t.match(/Rs\.?\s*([\d,]+)/i), date = t.match(new RegExp(`(\\d{1,2})\\s+(${MONTHS.join('|')})`, 'i'));
    return amt && date
      ? { kind: 'paid', amount: Number(amt[1].replace(/,/g, '')), day: date[1], month: date[2][0].toUpperCase() + date[2].slice(1).toLowerCase() }
      : { kind: 'unknown' };
  }
  if (/pending/i.test(t)) return { kind: 'pending', state: /state/i.test(t) };
  return { kind: 'unknown' };
}

// --- Operator dictation -> steps ---
const VERBS = {
  open: set('kholo', 'kholiye', 'khol', 'kholna', 'open', 'jao', 'jaiye', 'visit', 'खोलो', 'खोलिए', 'खोल', 'जाओ'),
  type: set('daalo', 'dalo', 'daaliye', 'daliye', 'daal', 'dal', 'likho', 'likhiye', 'type', 'enter', 'bharo', 'bhariye', 'fill', 'डालो', 'डालिए', 'लिखो', 'भरो'),
  click: set('dabao', 'dabaiye', 'dabaao', 'daba', 'click', 'press', 'tap', 'submit', 'दबाओ', 'दबाइए', 'क्लिक'),
  read: set('padho', 'padhiye', 'padh', 'read', 'batao', 'bataiye', 'dekho', 'पढ़ो', 'पढ़िए', 'पढो', 'बताओ'),
};
const DROP = set('ko', 'pe', 'par', 'mein', 'me', 'button', 'link', 'field', 'box', 'wala', 'waala', 'page', 'pr', 'को', 'पर', 'में', 'बटन');
const LEAD = set('aur', 'phir', 'fir', 'then', 'and', 'और', 'फिर');

export function parseWalkthrough(text) {
  return String(text ?? '')
    .split(/[,.;।\n]|\s(?:aur|phir|then|and|और|फिर)\s/i)
    .map(chunk => {
      let words = chunk.split(/\s+/).map(w => w.replace(/[^\p{L}\p{M}\p{N}{}\-]/gu, '')).filter(Boolean);
      while (words.length && LEAD.has(norm(words[0]))) words.shift();
      if (!words.length) return null;
      let action = '';
      for (const [a, verbs] of Object.entries(VERBS)) {
        const i = words.findIndex(w => verbs.has(norm(w)));
        if (i >= 0) { action = a; words.splice(i, 1); break; }
      }
      const digits = words.find(w => /^\d{6,}$/.test(w));
      words = words.filter(w => w !== digits && !DROP.has(norm(w)));
      return { action, target: words.join(' '), value: action === 'type' ? (digits || '{id}') : '' };
    })
    .filter(Boolean);
}
