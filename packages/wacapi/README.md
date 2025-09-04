# wacapi

TypeScript WhatsApp Business Cloud API client. Battery‑included essentials:

- Send text, image, document, audio, video, sticker messages (media by ID or HTTPS link)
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
import { createClient, sendTextMessage, sendAudioMessage, sendVideoMessage, sendStickerMessage, setDefaultClient } from 'wacapi'

const client = createClient({
  accessToken: process.env.WHATSAPP_TOKEN!,
  phoneNumberId: process.env.WHATSAPP_PHONE_ID!,
  // graphVersion defaults to v23.0
})
setDefaultClient(client)

await sendTextMessage({ to: '+15551234567', body: 'Hello from wacapi!' })
await sendAudioMessage({ to: '+15551234567', mediaId: 'AUD123' })
// or directly by link (no upload step)
await sendAudioMessage({ to: '+15551234567', mediaLink: 'https://cdn.example.com/audio.mp3' })
await sendVideoMessage({ to: '+15551234567', mediaId: 'VID123', caption: 'Clip' })
await sendVideoMessage({ to: '+15551234567', mediaLink: 'https://cdn.example.com/clip.mp4', caption: 'Clip' })
await sendStickerMessage({ to: '+15551234567', mediaId: 'STK123' })
await sendStickerMessage({ to: '+15551234567', mediaLink: 'https://cdn.example.com/sticker.webp' })
// reply context
await sendTextMessage({ to: '+15551234567', body: 'Replying', replyToMessageId: 'wamid.INBOUND123' })
// mark an inbound message read
await markMessageRead('wamid.INBOUND123')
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
| Send text / image / document / audio / video / sticker | ✅ (id or https link for media) |
| Media upload / download | ✅ |
| Retries + backoff (429, 5xx, network) | ✅ |
| Timeout / abort | ✅ |
| Rate limit metadata & error class | ✅ |
| Webhook challenge + signature verify | ✅ |
| Webhook payload parser (text/image/document/status) | ✅ |
| Inbound event dispatcher | ✅ |
| Diagnostics helper (path error) | ✅ |
| Interactive outbound (list + reply buttons) | ✅ |
| Reactions / location / contacts outbound | ✅ |
| Reply context (replyToMessageId -> context.message_id) | ✅ |
| Additional inbound events (location, interactive replies, reaction, contacts) | ✅ |
| Template messages (outbound) | ✅ initial |
| Additional inbound media (audio/video/sticker) | ✅ |
| Commerce order messages inbound | ✅ |
| Mark message read helper | ✅ |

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

## Interactive Messages (List & Reply Buttons)

Outbound helpers for WhatsApp interactive list and reply buttons are included. Inbound interactive replies are parsed into strongly typed events.

### Sending an Interactive List

```ts
import { sendInteractiveListMessage } from 'wacapi'

await sendInteractiveListMessage({
  to: '+15551234567',
  bodyText: 'Choose an item:',
  buttonText: 'Open',
  sections: [
    {
      title: 'Section A',
      rows: [
        { id: 'opt_a1', title: 'Alpha' },
        { id: 'opt_a2', title: 'Beta', description: 'Second option' },
      ],
    },
  ],
})
```

You must provide at least one section containing at least one row. Validation errors throw a `ValidationError` (code `VALIDATION`).

### Sending Reply Buttons

```ts
import { sendInteractiveButtonsMessage } from 'wacapi'

await sendInteractiveButtonsMessage({
  to: '+15551234567',
  bodyText: 'Continue?',
  buttons: [
    { id: 'yes', title: 'Yes' },
    { id: 'no', title: 'No' },
  ],
})
```

Provide 1–3 buttons (WhatsApp platform limit). 0 or >3 triggers `ValidationError`.

An alias `sendInteractiveReplyButtonsMessage` is also exported for backwards compatibility with earlier naming.

### Inbound Interactive Reply Events

When a user replies to an interactive list or button message, the parser produces discrete event types:

```ts
import { parseWebhookPayload } from 'wacapi'

const events = parseWebhookPayload(body)
for (const ev of events) {
  switch (ev.type) {
    case 'message:interactive:list_reply':
      console.log('List reply id/title:', ev.listId, ev.title)
      break
    case 'message:interactive:button_reply':
      console.log('Button reply id/title:', ev.buttonId, ev.title)
      break
  }
}
```

Other newly supported inbound types include `message:location`, `message:reaction`, and `message:contacts`.

### Direct Module Usage (Optional)

Low-level methods are also available via `client.messages.sendInteractiveList(...)` and `client.messages.sendInteractiveButtons(...)` if you prefer object-oriented style.

### Validation Summary

| Type | Requirement | Limit |
|------|-------------|-------|
| List | ≥ 1 section, ≥ 1 row per section | Platform row totals apply (not enforced yet) |
| Buttons | 1–3 buttons | 3 max |

Future: template message support & richer validation (row count caps) are on the roadmap.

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
