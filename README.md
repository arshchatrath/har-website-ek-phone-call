# Har Website, Bas Ek Phone Call Door

People check an online service by talking on an ordinary phone call. The agent opens the service's website in a cloud browser, types the caller's number, clicks the status button, reads the result from the page and speaks it back in simple, slow Hindi.

First user: Ramesh, a farmer in Bihar with a keypad phone, no mobile data and limited reading. He speaks Hindi with a Bhojpuri accent ("hamaar kist aail ba?").

All records are fictional. The "website" is a demo portal served by this app at `/demo/`.

## Run it

```bash
docker compose up --build        # open http://localhost:3000
```

Without Docker (Node 22+):

```bash
npm install
npx playwright install chromium   # skip on Windows if Microsoft Edge is installed (it's the default browser)
npm start                         # http://localhost:3000
npm test                          # 59 end-to-end checks with a real browser
```

The app needs no keys and no `.env`. Copy `.env.example` to `.env` only when you want to add the phone line.

## Screens

| URL | What it is |
|---|---|
| `/` | **Try a demo call**: the same conversation as the phone, using the mic and speaker (`hi-IN`), an on-screen keypad, a live transcript and a live view of the agent's browser. A simulated SMS appears when the caller says yes. In browsers without speech recognition (Firefox), type into the text box instead. |
| `/operator` | **Skill builder**: dictate a walkthrough with Wispr Flow into the text box (e.g. "Beneficiary Status kholo, registration number daalo, Get Data dabao, aur payment status padho"). It becomes editable steps (open / type / click / read). Test them on the demo site with a sample ID, see each step pass or fail, fix it and save it. The next call uses the newest skill for that service. |
| `/demo/` | The fictional website the agent operates. |

## Demo IDs (10 digits)

| Service | ID | The agent says |
|---|---|---|
| PM-Kisan | 1111111111 | Aapki PM-Kisan kist, do hazaar rupaye, 24 November ko jama ho gayi thi. |
| PM-Kisan | 2222222222 | Aapki kist abhi state ki jaanch mein hai. |
| PM-Kisan | 3333333333 | Is number ka record nahi mila. Number dobara bolna chahenge? |
| PNR | 4444444444 | Aapka ticket confirm hai. Coach S4, berth number 32. |
| PNR | 5555555555 | Aapka ticket waiting list mein hai. Aapka number 12 hai. |
| PNR | 6666666666 | Is number ka record nahi mila. Number dobara bolna chahenge? |

Keypad shortcuts: 1 = Kisan, 2 = PNR, then the 10 digits (or `#`), 1 = yes, 2 = no.

## How it works

```
caller ──(phone: Twilio  |  browser: Web Speech + SSE)──▶ engine.js (call flow)
                                                           │
                                   nlu.js (Hindi/Hinglish/Bhojpuri words, digits, yes/no)
                                                           │
                         skills.json ──▶ agent-browser.js (Playwright: open, type, click, read)
                                                           │
                                               demo website ──▶ page text ──▶ nlu.classify ──▶ spoken result
```

- **One call flow for both ways in.** `engine.js` is a state machine (intent → ID → confirm → lookup → result → SMS → more). The phone and the browser demo drive the same object.
- **The result always comes from the page text.** `classify()` needs every field it speaks (amount, date, coach, berth, waiting number) to be on the page. Otherwise the agent says it did not get a clear answer. It never guesses.
- **Recovery at each step:** unclear request (two tries, then keypad), wrong digit count ("Mujhe sirf 9 number mile"), one unclear group of digits (asks only for that group), 6 s silence (asks again in simpler words, then ends), out-of-scope requests, "bas" / "band karo", three failures → keypad → polite end. While the website runs it says "Ek pal rukiyega" at 5 s and offers one retry at 20 s.
- **Barge-in:** the browser stops speaking when the caller talks or presses a key. On the phone, Twilio `<Gather bargeIn>` does the same.

## Phone line (optional)

Set the `TWILIO_*` variables and `PUBLIC_URL` (see `.env.example`), then point the Twilio number's Voice webhook to `POST {PUBLIC_URL}/twilio/missed`. A missed call is rejected (free for the caller), and the agent calls back within about 5 s. Speech uses `hi-IN` with the Polly Aditi voice at 85 % speed. Webhooks are verified with the Twilio signature. One callback per number per minute. SMS goes out through Twilio after the caller says yes.

## Browser

`BROWSER=msedge` (default), `chromium` (Docker), `chrome` or `firefox`. Set `CDP_URL` to use a hosted cloud browser instead.

## Demo film

`film/` holds the source of the 2 min 55 s demo video, a paper pop-up book telling Ramesh's call. The paper laptop screens show real screen recordings of this prototype. The film is code (three.js + Canvas2D), rendered with the Lemo-Opuscar toolchain: `sh film/build.sh`. See `film/TREATMENT.md` and `film/CREDITS`.
