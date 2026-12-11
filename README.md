# PayDemo

A **dummy UPI payment app** (GPay / PhonePe style) built for a hackathon demo. Money is simulated, all accounts are fake, and every payment feeds the fraud-detection project **Fund Trail Investigator** in real time.

> No real bank, no real money, no real UPI network. Demo only.

---

## 1. What is inside

| Area | Details |
| --- | --- |
| Frontend | React 18, Vite, Tailwind CSS, mobile-first 390 × 844, dark mode, installable PWA |
| Backend | Node.js + Express, Socket.io, Server-Sent Events (SSE), JSON file persistence |
| Money | All amounts are stored as integer **paise**; APIs accept/return rupees |
| Data | 15 fake accounts across 4 banks (12 normal + 3 mule accounts), ~64 seeded transactions |
| Realtime | Socket.io toasts + SSE stream for Fund Trail Investigator |
| Demo panel | Hidden `/#/demo` route with 5 fraud scenarios, normal traffic and a live ticker |

Screens: Splash → Login → Home → Pay (UPI ID + contact + PIN keypad + success/failure) → Scan & Pay (camera QR, or pick a QR photo from the gallery) → My QR → Request money → History + filters + search + detail → Notifications → Profile/Settings → Demo control panel.

---

## 2. Run it

Requirements: **Node.js 18.17 or newer**.

```bash
npm install
npm run dev
```

That one command starts both processes:

- Frontend: <http://localhost:5173>
- Backend: <http://localhost:4000> (`/api/health`)

The server prints the LAN URLs on start, for example:

```
Local API : http://localhost:4000/api/health
Phone API : http://192.168.1.8:4000/api (frontend: http://192.168.1.8:5173)
```

Open the app, then log in with a UPI ID and its UPI PIN. For example `ravi@canara` with **`1234`**. The login screen lists a few sample UPI IDs. **The UPI PIN for every account is `1234`.**

Other commands:

```bash
npm run seed     # rewrite server/data/data.json from the seed script
npm run reset    # delete the data file (re-seeded on next start)
npm run build    # production build of the client (client/dist)
npm start        # start only the API (serves client/dist if it exists)
```

### Open it on a phone (same Wi-Fi)

1. Keep `npm run dev` running on your computer.
2. Find the **Phone** line in the terminal (or run `ipconfig` / `ifconfig` to get your LAN IP).
3. On the phone, open `http://<your-lan-ip>:5173`.
4. Allow the camera when the browser asks, for Scan & Pay.
5. If the page does not load, allow Node.js in your firewall and check that both devices are on the same network (guest Wi-Fi often blocks device-to-device traffic).

Open the app on two phones, log in as **Ravi Kumar** on one and **Anita Sharma** on the other, and send money between them to show live toasts.

### Install as an app (PWA)

- Android / Chrome: menu → **Add to Home screen**.
- iPhone / Safari: Share → **Add to Home Screen**.
- The manifest and service worker give a standalone display, the blue theme colour and offline caching of the app shell.

---

## 3. Demo accounts

Every account: PIN `1234`.

| Bank | Name | UPI ID | Account |
| --- | --- | --- | --- |
| Canara Bank | Ravi Kumar | `ravi@canara` | •••• 7890 |
| Canara Bank | Sunita Rao | `sunita@canara` | •••• 9001 |
| Canara Bank | Meera Joshi | `meera@canara` | •••• 5667 |
| State Bank | Anita Sharma | `anita@sbi` | •••• 3401 |
| State Bank | Vikram Singh | `vikram@sbi` | •••• 5443 |
| State Bank | Rahul Verma | `rahul@sbi` | •••• 0011 |
| HDFC Bank | Priya Nair | `priya@hdfc` | •••• 9012 |
| HDFC Bank | Neha Gupta | `neha@hdfc` | •••• 7665 |
| HDFC Bank | Ishita Bose | `ishita@hdfc` | •••• 7889 |
| ICICI Bank | Arjun Mehta | `arjun@icici` | •••• 4567 |
| ICICI Bank | Karan Patel | `karan@icici` | •••• 8776 |
| ICICI Bank | Farhan Khan | `farhan@icici` | •••• 4332 |

Pre-seeded fraud / mule accounts (tagged **MULE DEMO** in the login list):

| Type | Name | UPI ID | Behaviour |
| --- | --- | --- | --- |
| Rapid fan-out | QuickCash Traders | `quickcash@canara` | Takes a lump sum and splits it to 8 accounts |
| Pass-through / layering | Nova Enterprises | `nova@sbi` | Money in, money out within minutes |
| New account | Alpha Recruit | `alpha@hdfc` | Opened 1 day ago, receives large amounts |

---

## 4. Fraud demo panel

Open `/#/demo` directly, or **long-press the PayDemo logo** on the home screen, or use Profile → Demo control panel.

- **Rapid fan-out** – QuickCash sends ₹6,250 to 8 accounts (₹50,000 total).
- **Layering chain** – A → B → C → D → E, each hop keeps a cut.
- **Circular transfers** – ₹20,000 → ₹18,000 → ₹16,000 and back to the start.
- **Structuring** – six transfers just under ₹10,000 (₹9,200 – ₹9,800).
- **Sudden large transfer** – ₹45,000 into the new account, then ₹40,000 out.
- **Normal traffic** toggle – a realistic random payment every 3–5 seconds.
- Live ticker, total transaction counter, total volume, blocked account counter, reset.

Scenarios go through the **same payment pipeline** as the app (`executePayment`), so they appear in history, push Socket.io events and reach `/api/stream` exactly like normal payments. The delay between steps is `DEMO_DELAY_MS` (default 1500 ms, set 15000 for a slow "2 minute" fan-out).

---

## 5. API reference

Base URL: `http://localhost:4000`. All responses are JSON with `ok: true|false`. Errors look like:

```json
{ "ok": false, "error": { "code": "INSUFFICIENT_BALANCE", "message": "Insufficient balance in your account" } }
```

| Method | Path | Body / query | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | – | Service status |
| POST | `/api/login` | `{ upi }` | Demo login (no OTP) |
| GET | `/api/users` | – | All demo accounts (no PIN, no balance) |
| GET | `/api/users/:upi` | – | Name verification before a payment; a new UPI ID opens a new demo account (balance ₹0) |
| GET | `/api/balance/:upi?pin=1234` | – | Balance, requires the UPI PIN |
| POST | `/api/pay` | `{ fromUpi, toUpi, amount, note, pin }` | Payment |
| POST | `/api/request` | `{ fromUpi, toUpi, amount, note }` | Collect request |
| POST | `/api/request/:id/approve` | `{ pin }` | Approve and pay |
| POST | `/api/request/:id/decline` | – | Decline |
| GET | `/api/requests?upi=&status=` | – | List requests |
| GET | `/api/transactions?user=&from=&to=&since=&direction=&status=&limit=` | – | Filtered history |
| GET | `/api/transactions/export?format=json\|csv` | – | Graph / ML export |
| GET | `/api/stream` | – | SSE stream of new transactions |
| GET | `/api/webhook` | – | Registered webhooks |
| POST | `/api/webhook/register` | `{ url }` | Send every transaction to your URL |
| POST | `/api/fraud/alert` | `{ upi, reason, riskScore, action }` | Freeze or flag an account |
| GET | `/api/notifications?upi=` | – | User notifications |
| POST | `/api/notifications/read` | `{ upi }` | Mark all read |
| POST | `/api/pin` | `{ upi, oldPin, newPin }` | Change UPI PIN |
| GET | `/api/demo/status` | – | Scenario + traffic state, stats |
| POST | `/api/demo/scenario` | `{ scenario }` | Run a fraud scenario |
| POST | `/api/demo/traffic` | `{ enabled }` | Normal traffic on/off |
| POST | `/api/demo/topup` | `{ upi, rupees }` | Add demo money |
| GET | `/api/stats` | – | Counters and volume |
| POST | `/api/admin/reset` | – | Back to seed data |
| POST | `/api/admin/block/:upi` | `{ blocked, reason }` | Freeze / unfreeze |

CORS is open (`Access-Control-Allow-Origin: *` by default) so the fraud project can call the API from any origin.

### Transaction contract

Every record produced by `/api/pay`, `/api/stream`, webhooks and exports has this shape:

```json
{
  "txnId": "TXNMXJANM7M784V",
  "utr": "182578348305",
  "timestamp": "2026-12-11T13:03:02.000Z",
  "amount": 250.00,
  "currency": "INR",
  "note": "Dinner split",
  "fromUpi": "ravi@canara",
  "fromName": "Ravi Kumar",
  "fromAccountNo": "50100234567890",
  "fromBank": "Canara Bank",
  "toUpi": "anita@sbi",
  "toName": "Anita Sharma",
  "toAccountNo": "30897654123401",
  "toBank": "State Bank",
  "status": "SUCCESS",
  "channel": "UPI",
  "deviceId": "DEV-AND-4f2a1c",
  "ipAddress": "49.36.120.20",
  "balanceAfterSender": 38479.17,
  "balanceAfterReceiver": 21235.50
}
```

`amount`, `balanceAfterSender` and `balanceAfterReceiver` are in **rupees** (number, 2 decimals). The same payload also carries `amountPaise` (integer) if you prefer exact integer maths. `status` is `SUCCESS`, `FAILED` or `PENDING`; failed records are kept so the fraud model can learn from attempts.

---

## 6. Connect Fund Trail Investigator

### 6.1 Live listen with SSE

```js
const API = 'http://localhost:4000'; // deployed: https://your-api.onrender.com

const stream = new EventSource(`${API}/api/stream`);

stream.addEventListener('hello', (event) => {
  console.log('stream connected', JSON.parse(event.data));
});

stream.addEventListener('transaction', (event) => {
  const txn = JSON.parse(event.data); // exact contract above
  console.log(`${txn.fromUpi} -> ${txn.toUpi} ₹${txn.amount} (${txn.status})`);

  // Feed the Fund Trail graph:
  graph.addEdge({
    from: txn.fromUpi,
    to: txn.toUpi,
    amount: txn.amount,
    at: txn.timestamp,
    bankFrom: txn.fromBank,
    bankTo: txn.toBank,
  });
  graph.addNode(txn.fromUpi, { bank: txn.fromBank, account: txn.fromAccountNo });
  graph.addNode(txn.toUpi, { bank: txn.toBank, account: txn.toAccountNo });
});

stream.addEventListener('reset', () => {
  graph.clear(); // demo data was reset
});

// EventSource reconnects automatically; do not call stream.close() on errors.
```

> The browser's native `EventSource` cannot send custom headers, so the endpoint is CORS-open and needs no auth for the demo.

### 6.2 Freeze or flag an account from the fraud engine

```js
async function raiseAlert({ upi, reason, riskScore, action }) {
  const res = await fetch(`${API}/api/fraud/alert`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ upi, reason, riskScore, action }), // action: "FREEZE" | "FLAG"
  });
  return res.json();
}

// Example: the graph detects rapid fan-out on QuickCash Traders
await raiseAlert({
  upi: 'quickcash@canara',
  reason: 'Rapid fan-out: ₹50,000 split to 8 accounts',
  riskScore: 94,
  action: 'FREEZE',
});
```

What happens:

1. `FREEZE` blocks the account. Any further payment **from** it fails with `Account blocked by bank` (HTTP 403, code `ACCOUNT_BLOCKED`).
2. The account owner gets a **fraud-alert notification** in the app and a Socket.io toast.
3. **Inter-bank alert**: every account at *another* bank that earlier received money from the flagged account gets:

   > ⚠ Alert from Canara Bank: ₹6,250.00 received from a flagged account. Please review.

   It is stored in their notifications and pushed over Socket.io (`interbank:alert`).

The response lists every receiver that was warned:

```json
{
  "ok": true,
  "alert": { "upi": "quickcash@canara", "blocked": true, "riskScore": 94, "...": "..." },
  "notifiedReceivers": 6,
  "interbankAlerts": [{ "toUpi": "karan@icici", "message": "⚠ Alert from Canara Bank: ₹6,250.00 ..." }]
}
```

### 6.3 Webhook (server-to-server push)

```js
await fetch(`${API}/api/webhook/register`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ url: 'https://your-fraud-backend.com/hooks/paydemo' }),
});
```

Every new transaction is POSTed to that URL:

```json
{ "event": "transaction", "data": { "txnId": "...", "amount": 250, "...": "..." } }
```

### 6.4 Bulk export for the graph and the ML pipeline

```js
const json = await fetch(`${API}/api/transactions/export?format=json`).then((r) => r.json());
const csv = await fetch(`${API}/api/transactions/export?format=csv`).then((r) => r.text());
```

---

## 7. Deploy for free

### Frontend on Vercel or Netlify

1. Push this folder to GitHub.
2. Import the repo in Vercel (or Netlify).
3. Settings:
   - **Root directory:** `client`
   - **Build command:** `npm run build`
   - **Output directory:** `dist`
4. Add an environment variable:
   - `VITE_API_URL = https://<your-render-service>.onrender.com`
5. Deploy. The app uses hash routing (`/#/home`), so no rewrite rules are needed.

### Backend on Render

1. New → **Web Service** → connect the same repo.
2. Settings:
   - **Root directory:** repository root
   - **Build command:** `npm install`
   - **Start command:** `npm --workspace server run start`
3. Environment variables:
   - `ALLOWED_ORIGINS=*` (or your frontend URL)
   - `DEMO_DELAY_MS=1500`
4. Deploy. Render sets `PORT` automatically.
5. Open `https://<your-service>.onrender.com/api/health` and check `{"ok":true,...}`.

> Render's free instance sleeps after inactivity. Open the API once before the demo so the first request is fast.
>
> `data.json` is stored on the instance disk. On a free instance a redeploy can reset it — that is fine for a demo, and `POST /api/admin/reset` restores the seed anyway.

### Single-service option

`npm run build && npm start` serves the client from `client/dist` through the API server, so you can host everything as one Render service.

---

## 8. Project structure

```
.
├── package.json              # workspaces + one-command dev script
├── .env.example              # server environment example
├── README.md
├── scripts/
│   ├── make-icons.mjs        # generates the PWA PNG icons (no dependency)
│   └── smoke.mjs             # 42-check end-to-end API test
├── server/
│   ├── package.json
│   ├── data/data.json        # created on first run (persistence)
│   └── src/
│       ├── index.js          # env loader + boot
│       ├── app.js            # Express routes, Socket.io, SSE, webhooks
│       ├── core.js           # payment engine, requests, notifications
│       ├── db.js             # in-memory store + atomic JSON persistence
│       ├── seed.js           # 15 accounts, 64 transactions, fraud history
│       ├── demo.js           # 5 fraud scenarios + normal traffic
│       ├── txn.js            # transaction record builder
│       ├── money.js          # integer paise helpers
│       └── seed-cli.js       # npm run seed
└── client/
    ├── index.html
    ├── vite.config.js        # host: true, proxy to :4000
    ├── tailwind.config.js
    ├── public/               # manifest, service worker, icons
    └── src/
        ├── App.jsx           # routes
        ├── components/       # phone frame, nav, PIN pad, toasts, icons…
        ├── lib/              # api client, store, format, haptics
        └── pages/            # 13 screens incl. the /demo panel
```

---

## 9. Five-step stage demo

1. **Open on two phones** (or two browser tabs). Log in as **Ravi Kumar** (`ravi@canara`) on phone A and **Anita Sharma** (`anita@sbi`) on phone B.
2. **Pay with the PIN.** On phone A tap **Pay to UPI ID**, enter `anita@sbi`, press **Verify and continue**, type `500`, add a note, then enter PIN `1234`. The green tick, the receipt and the toast on phone B appear within a second.
3. **Show the fraud panel.** Long-press the PayDemo logo (or open `/#/demo`) and press **Rapid fan-out**. The ticker fills up live and the transaction and volume counters climb.
4. **Let the fraud engine react.** From Fund Trail Investigator (or curl) call `/api/fraud/alert` with `{"upi":"quickcash@canara","reason":"Rapid fan-out","riskScore":94,"action":"FREEZE"}`. The app shows the freeze toast; open **Notifications** on an account at another bank (for example `karan@icici`) and show *⚠ Alert from Canara Bank: ₹X received from a flagged account*.
5. **Show the block.** Go back to the demo panel, or try a payment from a frozen account — it fails with **“Account blocked by bank”**. Press **Reset data** on the demo panel to restore the seed for the next run.

---

## 10. Notes and limits

- No OTP, no real bank, no real UPI. Do not use it for real payments.
- PIN attempts: 3 wrong PINs lock the account (`423 PIN_LOCKED`). Reset the demo data to unlock everything.
- Limits: ₹1 minimum, ₹1,00,000 maximum per payment.
- Camera scanning needs HTTPS or `localhost`; on a phone over plain HTTP some browsers block the camera. Use the manual UPI ID entry then (the scanner shows a friendly message).
- `data.json` is written atomically (temp file + rename) and debounced; `POST /api/admin/reset` restores the seed instantly.
- The integration contract above is the only thing Fund Trail Investigator needs; every channel (pay, request approval, demo scenario, normal traffic) produces the same record shape.
