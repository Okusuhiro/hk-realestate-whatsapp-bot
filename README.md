# HK Real Estate WhatsApp Bot

A bilingual (English / Cantonese) WhatsApp chatbot for Hong Kong real estate lead capture. It guides users through a structured conversation, scores leads, and logs completed enquiries to Google Sheets.

## Environment Variables

Copy `.env.example` values into a local `.env` file, or set the same variables in the Railway dashboard.

| Variable | Description | Where to find it |
|----------|-------------|------------------|
| `PHONE_NUMBER_ID` | WhatsApp Cloud API phone number ID used to send messages | [Meta Developer Dashboard](https://developers.facebook.com/) → Your App → **WhatsApp** → **API Setup** → *Phone number ID* |
| `ACCESS_TOKEN` | Permanent or long-lived access token for the WhatsApp Cloud API | Meta Developer Dashboard → **WhatsApp** → **API Setup** → *Temporary* token (dev) or generate a **System User** token in Business Settings for production |
| `VERIFY_TOKEN` | A secret string you choose; Meta sends this back during webhook verification | Create any strong random string (e.g. `choose-a-long-random-string`). Generate a strong random token and never commit the real one. Must match exactly what you enter in the Meta webhook configuration |
| `WHATSAPP_APP_SECRET` | Meta App Secret used to verify `X-Hub-Signature-256` on incoming webhook POSTs | Meta App Dashboard → **App Settings** → **Basic** → **App Secret**. Webhook POST requests are rejected (`403`) if this is not set |
| `WHATSAPP_BUSINESS_ACCOUNT_ID` | Your WhatsApp Business Account (WABA) ID | Meta Developer Dashboard → **WhatsApp** → **API Setup** → *WhatsApp Business Account ID* |
| `GOOGLE_SHEET_ID` | ID of the Google Sheet where leads are appended | Google Sheets URL: `https://docs.google.com/spreadsheets/d/{SHEET_ID}/edit` |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Full JSON contents of the Google service account key | [Google Cloud Console](https://console.cloud.google.com/) → **IAM & Admin** → **Service Accounts** → Create key (JSON), then paste the JSON string. Share the Sheet with the service account `client_email` as **Editor** |
| `PORT` | HTTP port (optional locally) | Railway sets this automatically in production. Defaults to `3000` locally |

## Local Development

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment**

   Create a `.env` file in the project root with all variables listed above. Set `GOOGLE_SERVICE_ACCOUNT_JSON` to your Google service account JSON string.

3. **Run the dev server**

   ```bash
   npm run dev
   ```

   The server starts on `http://localhost:3000` (or your `PORT`). Health check: `http://localhost:3000/health`.

4. **Expose localhost with ngrok** (required for Meta webhooks)

   ```bash
   ngrok http 3000
   ```

   Copy the HTTPS forwarding URL (e.g. `https://abc123.ngrok-free.app`). Use `https://abc123.ngrok-free.app/webhook` as the webhook URL in Meta (see below).

## Deployment Steps

### Step 1: Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit: HK Real Estate WhatsApp Bot"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/hk-realestate-whatsapp-bot.git
git push -u origin main
```

> Do not commit `.env` or service account JSON files. They are listed in `.gitignore`.

### Step 2: Deploy on Railway

1. Go to [railway.app](https://railway.app) and sign in.
2. Click **New Project** → **Deploy from GitHub repo**.
3. Select your `hk-realestate-whatsapp-bot` repository.

### Step 3: Add environment variables

In Railway: **Project** → your service → **Variables**. Add every variable from the table above (except `PORT`, which Railway provides).

For the Google service account on Railway, set `GOOGLE_SERVICE_ACCOUNT_JSON` to the contents of your service account JSON key file (never commit the JSON file to the repo).

Ensure the Sheet is shared with the service account email.

### Step 4: Public URL

Railway assigns a URL such as:

`https://yourbot.up.railway.app`

Open **Settings** → **Networking** → **Generate Domain** if needed. Confirm `/health` returns `{"status":"ok",...}`.

### Step 5: Configure Meta webhook

1. [Meta Developer Dashboard](https://developers.facebook.com/) → Your App → **WhatsApp** → **Configuration**.
2. **Webhook URL:** `https://yourbot.up.railway.app/webhook`
3. **Verify token:** your `VERIFY_TOKEN` value (must match Railway variable exactly).
4. Click **Verify and save**.

### Step 6: Subscribe to webhook fields

Under **Webhook fields**, subscribe to:

- **messages**

## Connecting Meta Webhook

### GET verification handshake

When you click **Verify and save**, Meta sends a `GET` request to your webhook URL:

```
GET /webhook?hub.mode=subscribe&hub.verify_token=YOUR_TOKEN&hub.challenge=RANDOM_STRING
```

Your server (`handlers/webhookHandler.js`):

1. Checks `hub.mode === 'subscribe'`.
2. Compares `hub.verify_token` to `process.env.VERIFY_TOKEN`.
3. If they match, responds with HTTP `200` and the raw `hub.challenge` string in the body.
4. If they do not match, responds with `403`.

Meta only activates the webhook after a successful challenge response.

### POST message events

After verification, Meta sends `POST /webhook` with message payloads. The handler responds immediately with `EVENT_RECEIVED`, then processes text messages asynchronously (conversation flow, WhatsApp replies, Google Sheets logging).

### Important

- `VERIFY_TOKEN` in Railway must be **identical** to the token entered in the Meta dashboard (case-sensitive).
- The webhook URL must be **HTTPS** (Railway and ngrok both provide this).
- For local testing, update the Meta webhook URL each time ngrok restarts unless you use a reserved ngrok domain.

## Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Run production server (`node server.js`) |
| `npm run dev` | Run with nodemon |

## Project structure

```
├── server.js              # Express entry + /health
├── routes/webhook.js      # GET/POST /webhook
├── handlers/              # Webhook + conversation logic
├── services/              # WhatsApp API + Google Sheets
├── Procfile               # Railway/Heroku process
└── railway.toml           # Railway deploy config
```
