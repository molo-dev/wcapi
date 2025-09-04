# wacapi Demo Test App

This directory contains a Vite + React + Tailwind demo UI that exercises the local `wacapi` library **without exposing your WhatsApp Cloud API access token in the browser**.

## Architecture
- `server/` (Express) hosts:
  - `POST /api/send/text|image|document|interactive/list|interactive/buttons` proxy endpoints (uses server-side token)
  - `POST /webhook` for inbound Cloud API webhooks (parses with `parseWebhookPayload`)
  - `GET /events` Server-Sent Events stream feeding the React UI
- `src/App.tsx` consumes SSE, renders outbound/inbound logs, and allows manual webhook JSON simulation.

## Environment Variables
Two separate `.env` files (copy each example file first):

1. Server (`server/.env` from `server/.env.example`):
```
WHATSAPP_ACCESS_TOKEN=EA...
WHATSAPP_PHONE_NUMBER_ID=123456789012345
DEMO_SERVER_PORT=9002
DEMO_SERVER_HOST=0.0.0.0
# Optional small auth layer for /env endpoint (send via x-env-key or Bearer token)
DEMO_ENV_KEY=change-me
```
2. Client (`.env` from `.env.example`):
```
VITE_DEMO_SERVER_URL=http://localhost:9002
VITE_WHATSAPP_PHONE_NUMBER_ID=123456789012345
# If set and server secures /env with DEMO_ENV_KEY, provide matching key
VITE_DEMO_ENV_KEY=change-me
```
Only `VITE_` prefixed vars are exposed to the browser (Vite convention). The access token must **never** be placed in the client `.env`.

## Running Locally
From repo root after installing dependencies:
```bash
# 1. Start server
cd test-app/server
cp .env.example .env   # if not yet created
$EDITOR .env           # fill in real credentials
npm run dev

# 2. In another terminal start client
cd ../
cp .env.example .env   # optional, for display / custom server URL
npm run dev
```
Open the Vite URL (e.g. http://localhost:5173). Outbound messages use the proxy. Inbound events appear live via SSE.

## Webhook Setup
Expose the server with a tunnel:
```bash
ngrok http 9002
```
Configure the Meta App callback URL to `https://<ngrok-domain>/webhook`.

## Simulating Events
Paste raw webhook JSON into the "Simulate Incoming Webhook" textarea and click "Parse & Append" to test parsing without hitting the real API.

## Notes
- Media endpoints by default fetch remote URLs, upload to WhatsApp, then send by media id. Pass `{"useLink": true}` in the JSON body of `/api/send/(image|document|audio|video|sticker)` to skip upload and send directly by HTTPS link. The demo UI now exposes a per-media "Send by direct link (skip upload)" checkbox that toggles this behavior (enabled by default).
- SSE auto-reconnects by browser behavior.
- Some helper function parameter types still require light casting for branded IDs; planned refinement.

## Next Enhancements (Planned)
- Webhook signature & challenge verification utilities integrated into server.
- Interactive / template message sending forms.
- File picker for local media uploads.
- Advanced filtering, search, and JSON diff view for inbound events.

---
MIT Licensed.
