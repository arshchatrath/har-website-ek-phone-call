# Har Website, Bas Ek Phone Call Door

**Check any government website just by making a phone call, in Hindi.**

Ramesh is a farmer in Bihar. He has a keypad phone, no mobile data, and can't read well. To find out if his PM-Kisan money arrived, he has to go to a cyber cafe and pay a fee.

With this app, he just calls. The agent opens the website in a cloud browser, types his number, clicks the button, reads the answer on the page, and tells him in simple, slow Hindi. If he wants, it sends the answer by SMS.

- **Live link:** https://ek-phone-call.onrender.com (free hosting: if nobody has used it for 15 minutes, the first visit takes about a minute to load)
- **Pitch deck:** [`deck/pitch-deck.pdf`](deck/pitch-deck.pdf)

All records are fictional. The "government website" is a demo site that this app serves at `/demo/`.

## Run it

You only need Docker. No API keys and no `.env` file needed.

```bash
docker compose up --build
```

Open http://localhost:3000.

Without Docker (Node 22+):

```bash
npm install
npx playwright install chromium
BROWSER=chromium npm start     # http://localhost:3000
npm test                       # 59 end-to-end checks in a real browser
```

## Try it

| Page | What you can do |
|---|---|
| `/` | **Make a demo call.** Talk with your mic (Hindi), or use the on-screen keypad. You see the live transcript and what the agent's browser is doing. If your browser has no speech recognition (Firefox), type instead. |
| `/operator` | **Teach the agent a new website, no code.** Describe the steps in one sentence (e.g. "Beneficiary Status kholo, registration number daalo, Get Data dabao, aur payment status padho"). It becomes steps (open, type, click, read) that you can test and save. The next call uses them. |
| `/demo/` | The fictional website the agent uses. |

Demo numbers to say or type (10 digits):

| Service | Number | The agent says |
|---|---|---|
| PM-Kisan | 1111111111 | Aapki PM-Kisan kist, do hazaar rupaye, 24 November ko jama ho gayi thi. |
| PM-Kisan | 2222222222 | Aapki kist abhi state ki jaanch mein hai. |
| PM-Kisan | 3333333333 | Is number ka record nahi mila. |
| Train PNR | 4444444444 | Aapka ticket confirm hai. Coach S4, berth number 32. |
| Train PNR | 5555555555 | Aapka ticket waiting list mein hai. Aapka number 12 hai. |
| Train PNR | 6666666666 | Is number ka record nahi mila. |

Keypad: press 1 for Kisan or 2 for PNR, then the 10 digits. 1 = yes, 2 = no.

## How it works

```mermaid
flowchart LR
    A["📞 Caller<br/>phone call or browser demo"] -->|speech or keypad| B["engine.js<br/>call flow"]
    B <--> C["nlu.js<br/>understands Hindi, Hinglish,<br/>Bhojpuri, digits, yes/no"]
    B -->|"which website?"| D["skills.json<br/>steps for each website"]
    D --> E["agent-browser.js<br/>cloud browser (Playwright):<br/>open, type, click, read"]
    E --> F["🌐 Website<br/>(demo site at /demo/)"]
    F -->|page text| B
    B -->|"spoken answer + optional SMS"| A
    G["/operator<br/>skill builder"] -->|saves new steps| D
```

1. **The caller asks** ("meri kist aayi kya?") and gives their 10-digit number by voice or keypad.
2. **`engine.js`** runs the call step by step: what to check → number → confirm → look it up → answer → SMS → anything else?
3. **`nlu.js`** turns what the caller said into meaning. It is simple word rules, no AI model, so it is fast and free.
4. **`agent-browser.js`** opens a real browser and follows the saved steps for that website from **`skills.json`**.
5. **The answer always comes from the page text.** If the page doesn't clearly say the amount, date or seat, the agent says so. It never guesses.

If something goes wrong, the agent helps: it asks again in simpler words, asks only for the missing digits, offers the keypad, says "Ek pal rukiyega" when the website is slow, and ends the call politely.

## What's where

```
.
├── server.js            Web server: pages, demo call stream, operator API, demo website, phone line (Twilio)
├── engine.js            The call conversation, step by step
├── nlu.js               Understands Hindi/Hinglish/Bhojpuri words and numbers; reads the result from the page
├── agent-browser.js     Runs the website steps in a real browser (Playwright)
├── skills.json          Saved steps for each website (made in /operator)
├── test.js              59 end-to-end checks (npm test)
├── public/              The pages you see
│   ├── index.html         Demo call page (/)
│   ├── operator.html      Skill builder (/operator)
│   └── app.css            Shared styles
├── deck/                Pitch deck
│   ├── pitch-deck.pdf
│   └── pitch-deck.pptx
├── Dockerfile           Builds the app with Chromium included
├── docker-compose.yml   One-command start on port 3000
└── .env.example         Optional phone-line settings (app runs without it)
```

## What it depends on

| Part | Used now | If it gets costly or stops working |
|---|---|---|
| Phone line | Twilio (optional) | Same setup works with Exotel, Plivo or Ozonetel. The browser demo needs nothing. |
| Speech | Browser speech (demo), Twilio `hi-IN` (phone) | Swap to Bhashini or AI4Bharat. The keypad always works. |
| Understanding | Our own word rules (`nlu.js`) | Nothing to pay for. No AI model in the call. |
| Browser | Playwright + Chromium, open source | Self-hosted, or a hosted browser through `CDP_URL`. |

## Settings (all optional)

Copy `.env.example` to `.env` only if you want the real phone line. Without it, the app shows "Phone line not configured" and everything else works.

- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_NUMBER`, `PUBLIC_URL`: the phone line. The caller gives a missed call (free) and the agent calls back.
- `BROWSER`: `chromium` (Docker), `msedge`, `chrome` or `firefox`.
- `CDP_URL`: use a hosted cloud browser instead of a local one.
