// Timeline for "Ramesh Ki Kist" (seconds). Voice lengths: voices/en/dur.json, voices/hi/dur.json
export const DUR = 175.0;
export const OPEN = [3.5, 6.2];                 // cover opens
export const CLOSE = [161.8, 164.6];            // book closes at the end
// page turns: [start, end, fromSpread, toSpread]
export const TURNS = [[32.2, 34.6, 1, 2], [45.0, 47.0, 2, 3], [93.8, 96.0, 3, 4], [133.6, 135.8, 4, 5], [144.4, 146.6, 5, 6]];
export const SPREAD_T = [[0, 6.2], [6.2, 34.6], [34.6, 47.0], [47.0, 96.0], [96.0, 135.8], [135.8, 146.6], [146.6, CLOSE[1]]];

// Narration (English): [id, start, subtitle]; voices/en/<id>.wav
export const VO = [
  ['n01', 7.2, 'This is Ramesh. He grows wheat and lentils, in a small village in Bihar.'],
  ['n02', 13.0, 'He has a keypad phone. No internet. And small print is hard for him to read.'],
  ['n03', 18.9, 'But the answers he needs live on websites. Has my farm money come? Is my train seat confirmed?'],
  ['n04', 26.1, 'Today, that means a bus to the cyber cafe, twelve kilometres away, and a fee.'],
  ['n05', 35.0, 'Now, Ramesh gives one missed call. It costs him nothing.'],
  ['n06', 39.75, 'And a few seconds later… the phone rings back.'],
  ['n07', 61.85, 'He just talks. Hindi, Bhojpuri, a little English. Whatever comes naturally.'],
  ['n08', 78.0, 'Digits in any mix. Or he taps them on the keypad.'],
  ['n09', 96.4, 'Now the agent opens the website in a cloud browser. It types the number, clicks the button, and reads the answer right off the page.'],
  ['n10', 105.9, "It never guesses. If the page doesn't say it, the agent doesn't either."],
  ['n11', 129.4, 'And the text message comes only after he says yes.'],
  ['n12', 136.2, 'Train tickets work the same way.'],
  ['n13', 147.0, 'New website? An operator simply says the steps out loud, with Wispr Flow.'],
  ['n14', 152.9, 'Open. Type. Click. Read. Tested on the real site, saved as a skill, and the very next call can use it.'],
  ['n15', 165.0, 'Every website. Just one phone call away.'],
];
// Long subtitles in two parts: id -> [[offset s, text], ...]
export const VO_SPLIT = {};   // long lines show as one two-line subtitle

// Dialogue (Hindi voice): [id, who, start, bubble (romanised, as spoken), English subtitle]; voices/hi/<id>.wav
export const DLG = [
  ['a1', 'agent', 47.6, 'Namaste! PM-Kisan ki kist ya train ka PNR? Bataiye, kya check karna hai?', 'Hello! You can check your PM-Kisan instalment or a train PNR. What would you like to check?'],
  ['r1', 'ramesh', 58.8, 'Hamaar kist aail ba ki na?', 'Has my instalment come?'],
  ['a2', 'agent', 67.75, 'Apna das digit ka number ek-ek digit boliye, ya keypad se daaliye.', 'Say your ten-digit number one digit at a time, or type it on the keypad.'],
  ['r2', 'ramesh', 73.3, 'Ek, ek, one, one, ek, ek, one, one, ek, ek.', '"One, one, one, one…" in Hindi and English, mixed'],
  ['a3', 'agent', 82.15, 'Aakhri chaar number 1 1 1 1. Sahi hai? Haan ya na boliye.', 'The last four digits are 1 1 1 1. Is that right? Say yes or no.'],
  ['r3', 'ramesh', 89.3, 'Theek ba.', 'Right.'],
  ['a4', 'agent', 91.35, 'Theek hai, main status check kar raha hoon.', "Okay, I'm checking the status."],
  ['a5', 'agent', 114.0, 'Aapki PM-Kisan kist, do hazaar rupaye, 24 November ko jama ho gayi thi.', 'Your PM-Kisan instalment of 2,000 rupees was credited on 24 November.'],
  ['a6', 'agent', 121.6, 'Dobara sunaun, ya aapke number par SMS bhej doon?', 'Shall I repeat that, or send an SMS to your number?'],
  ['r4', 'ramesh', 126.7, 'Haan, SMS bhej dijiye.', 'Yes, send the SMS.'],
  ['a7', 'agent', 139.5, 'Aapka ticket waiting list mein hai. Aapka number 12 hai.', 'Your ticket is on the waiting list. Your number is 12.'],
];

// Thought bubbles over Ramesh (no voice): [start, end, text]
export const THINK = [[21.8, 25.6, 'Paisa aaya?'], [23.2, 25.6, 'Seat confirm?']];
// Chapter banners: [start, end, small line, big line]
export const CHAPTERS = [
  [6.8, 10.4, 'Chapter 1', "Ramesh's question"],
  [34.9, 38.3, 'Chapter 2', 'One missed call'],
  [47.2, 50.8, 'Chapter 3', 'Just talk'],
  [96.2, 99.8, 'Chapter 4', 'The agent opens the website'],
  [136.0, 139.4, 'Chapter 5', 'Train tickets too'],
  [146.8, 150.4, 'Chapter 6', 'Teach it a new website'],
];
// Sound-word pops: [t, text, anchor name, colours]
export const ACTIONS = [
  [36.8, 'TRING!', 'phone', ['#fff35a', '#ff9a2e']], [37.7, 'cut!', 'phone', ['#ffffff', '#ff6159']],
  [44.0, 'TRING TRING!', 'phone', ['#fff35a', '#ff9a2e']], [120.9, 'WAAH!', 'ramesh', ['#a8f0ff', '#3fa1ff']],
  [132.0, 'ding!', 'ramesh', ['#d5ffb0', '#3aa676']], [158.8, 'SAVED!', 'saved', ['#fff35a', '#ff9a2e']],
];
// Real app footage on the paper laptops: [film start, film end, folder, footage start s]; frames at 12 fps
export const FOOTAGE = [[96.0, 114.0, 'call', 8.0], [146.6, 161.8, 'operator', 0.0]];
export const FOOTAGE_FRAMES = { call: 332, operator: 183 };
export const END_CARD = [165.4, DUR];
export const REPO = 'github.com/arshchatrath/har-website-ek-phone-call';
