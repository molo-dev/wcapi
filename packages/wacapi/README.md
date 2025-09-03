# wacapi

TypeScript WhatsApp Business Cloud API client. Battery‑included essentials:

- Send text, image, and document messages (media by ID)
- Upload & download media (binary safe)
- Automatic retries with exponential backoff + jitter (429, 5xx, transient network)
- Timeout & AbortController support
- Rate limit header parsing (Retry-After / X-RateLimit-Reset)
- Structured error hierarchy (`HTTPError`, `RateLimitError`, `TimeoutError`, `ValidationError`, `WebhookSignatureError`)
- Webhook challenge + signature verification utilities
- Webhook payload parsing + in‑memory event dispatcher
- Lightweight runtime guards & outbound payload validation
- Diagnostics helper for common path mistakes (Graph code 2500)

> Works in Node 18+, Bun. Deno / edge runtimes should work (fetch + Web Crypto only), not yet in CI.

## Install

```bash
npm install wacapi
# or
pnpm add wacapi
# or
bun add wacapi
```

## Quick Start

```ts
import { createClient, sendTextMessage, setDefaultClient } from 'wacapi'

const client = createClient({
  accessToken: process.env.WHATSAPP_TOKEN!,
  phoneNumberId: process.env.WHATSAPP_PHONE_ID!,
  // graphVersion defaults to v23.0
})
setDefaultClient(client)

await sendTextMessage({
  to: '+15551234567',
  body: 'Hello from wacapi!',
})
```

## Direct Client Usage

```ts
import { WhatsAppClient } from 'wacapi'

const client = new WhatsAppClient({
  accessToken: process.env.WHATSAPP_TOKEN!,
  phoneNumberId: process.env.WHATSAPP_PHONE_ID!,
})

// Upload + send an image
const arr = await fetch('https://via.placeholder.com/300').then(r => r.arrayBuffer())
const { id: mediaId } = await client.uploadMedia({
  data: arr,
  contentType: 'image/png',
  filename: 'example.png',
})
await client.sendImageByMediaId({
  to: '+15551234567',
  mediaId,
  caption: 'Sent via wacapi',
})
```

## Webhook Verification & Parsing

```ts
import {
  verifyWebhookChallenge,
  verifyWebhookSignature,
  parseWebhookPayload,
  createWebhookEventDispatcher,
} from 'wacapi'

// GET challenge
const { valid, status, body } = verifyWebhookChallenge(req.query, process.env.WEBHOOK_VERIFY_TOKEN!)
if (!valid) return new Response(body, { status })

// POST signature + events
const raw = await request.arrayBuffer()
const sig = request.headers.get('x-hub-signature-256')
const ok = await verifyWebhookSignature(process.env.APP_SECRET!, new Uint8Array(raw), sig)
if (!ok) return new Response('Invalid signature', { status: 401 })
const events = parseWebhookPayload(JSON.parse(new TextDecoder().decode(raw)))

const dispatcher = createWebhookEventDispatcher()
dispatcher.on('message:text', e => console.log('inbound text', e.body))
for (const ev of events) await dispatcher.emit(ev)
```

## Error Handling & Diagnostics

```ts
import { sendTextMessage, HTTPError, diagnoseWhatsAppPathError } from 'wacapi'

try {
  await sendTextMessage({ to: '+15551234567', body: 'Hi' })
} catch (e) {
  if (e instanceof HTTPError) {
    console.error('Status:', e.status, 'Graph:', e.graphError)
    const advice = diagnoseWhatsAppPathError(e, process.env.WHATSAPP_PHONE_ID)
    if (advice) console.error('Advice:', advice)
  }
  throw e
}
```

## Runtime Guards (Lightweight)

```ts
import { isSendTextParams, assertSendTextParams, validateOutboundTextPayload } from 'wacapi'

const payload = { to: '+15551234567', body: 'Hello' }
if (isSendTextParams(payload)) {
  // type narrows
}
assertSendTextParams(payload) // throws ValidationError if invalid
validateOutboundTextPayload({ to: '+1...', body: '...' })
```

## Feature Snapshot

| Feature | Status |
|---------|--------|
| Send text / image / document | ✅ |
| Media upload / download | ✅ |
| Retries + backoff (429, 5xx, network) | ✅ |
| Timeout / abort | ✅ |
| Rate limit metadata & error class | ✅ |
| Webhook challenge + signature verify | ✅ |
| Webhook payload parser (text/image/document/status) | ✅ |
| Inbound event dispatcher | ✅ |
| Diagnostics helper (path error) | ✅ |
| Extended message types (templates/interactive) | 🚧 planned |
| More inbound event variants | 🚧 planned |

## Minimal API Surface (selected)

```ts
import {
  createClient,
  WhatsAppClient,
  sendTextMessage,
  sendImageMessage,
  uploadMedia,
  downloadMedia,
  verifyWebhookSignature,
  parseWebhookPayload,
  createWebhookEventDispatcher,
  HTTPError,
  RateLimitError,
  diagnoseWhatsAppPathError,
} from 'wacapi'
```

Everything is exported from the root; avoid deep `dist/` paths (unstable). Package is fully tree-shakeable (`"sideEffects": false`).

## Environment Variables (Typical)

```
WHATSAPP_TOKEN=EA...               # system user or app token with message send scope
WHATSAPP_PHONE_ID=123456789012345  # phone number ID (NOT business/WABA ID)
APP_SECRET=...                     # for webhook signature verification
WEBHOOK_VERIFY_TOKEN=...           # challenge token you choose
```

If you see Graph code 2500 Unknown path components: you likely used a Business (WABA) ID instead of phone number ID. Fetch the correct ID:

```bash
curl -H "Authorization: Bearer $WHATSAPP_TOKEN" \
  "https://graph.facebook.com/v23.0/$BUSINESS_ID/phone_numbers?fields=id,display_phone_number"
```
Use the returned `id` for `WHATSAPP_PHONE_ID`.

## License

MIT

---

For detailed development roadmap see the repository root README + `todo.md` in the monorepo.
