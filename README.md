# wcapi

A TypeScript WhatsApp Business Cloud API client library (modular, strongly typed, framework-agnostic).

## Installation

```bash
bun add wacapi
# or
npm install wacapi
# or
pnpm add wacapi
```

## Quick Start (Minimal)

```typescript
import {
  createClient,
  setDefaultClient,
  sendTextMessage,
} from 'wacapi'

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

## Adding To Your Project (package.json & Imports)

Install (choose one):

```bash
bun add wacapi
npm install wacapi
pnpm add wacapi
```

Minimal `package.json` snippet (Node ESM project):

```jsonc
{
  "name": "my-app",
  "type": "module", // enables ESM in Node
  "dependencies": {
    "wacapi": "^0.1.0"
  }
}
```

CommonJS project (no `"type": "module"`):

```jsonc
{
  "name": "my-cjs-app",
  "dependencies": {
    "wacapi": "^0.1.0"
  }
}
```

### Import Patterns

ESM / TypeScript (recommended):

```ts
import {
  createClient,
  sendTextMessage,
  sendImageMessage,
  sendDocumentMessage,
  sendAudioMessage,
  sendVideoMessage,
  sendStickerMessage,
  sendReactionMessage,
  sendLocationMessage,
  sendContactsMessage,
  sendInteractiveListMessage,
  sendInteractiveButtonsMessage,
  sendMessage, // generic escape hatch
  verifyWebhookSignature,
} from 'wacapi'
```

CommonJS:

```js
const { createClient, sendTextMessage, verifyWebhookSignature } = require('wacapi')
```

Dynamic import (useful in serverless cold paths):

```ts
const { createClient } = await import('wacapi')
```

Edge / Bun runtime (still standard ESM):

```ts
import { createClient } from 'wacapi'
```

### Tree-Shaking / Bundle Size

The package sets `"sideEffects": false` so bundlers (Vite, Webpack, Rollup, esbuild) can tree‑shake unused exports. Always import only what you need from the root:

```ts
// Good
import { createClient } from 'wacapi'

// Avoid deep private paths – only the package root export surface is stable.
// import { something } from 'wacapi/dist/...'
```

### TypeScript Support

Type declarations are bundled. No extra `@types/*` install is required. Ensure your `tsconfig.json` includes the default module resolution (NodeNext / Node16 or Node) and you’re set:

```jsonc
{
  "compilerOptions": {
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true
  }
}
```

### Runtime Requirements

Works on:
- Node 18+ (fetch, URL, crypto.subtle available natively)
- Bun (tested via bun test)
- Deno (should work; not yet in CI)
- Serverless / Edge (no native dependencies; uses Web Crypto & fetch)

### Quick End‑to‑End Example

```ts
import { createClient, sendTextMessage, sendAudioMessage, sendMessage } from 'wacapi'

const client = createClient({
  accessToken: process.env.WHATSAPP_TOKEN!,
  phoneNumberId: process.env.WHATSAPP_PHONE_ID!,
})

// simple text
await sendTextMessage({ to: '+15551234567', body: 'Hello again' })

// audio by previously uploaded media id
await sendAudioMessage({ to: '+15551234567', mediaId: 'MEDIA_AUDIO_ID' })

// audio directly by HTTPS link (no prior upload) – provide exactly one of mediaId or mediaLink
await sendAudioMessage({ to: '+15551234567', mediaLink: 'https://cdn.example.com/hello.m4a' })

// reply context (responding to an inbound message)
await sendTextMessage({ to: '+15551234567', body: 'Replying here', replyToMessageId: 'wamid.INBOUND123' })

// mark an inbound message as read (read receipt)
import { markMessageRead } from 'wacapi'
await markMessageRead('wamid.INBOUND123')

// send a template message (outbound template with variables)
import { sendTemplateMessage } from 'wacapi'
await sendTemplateMessage({
  to: '+15551234567',
  name: 'order_update',
  language: 'en_US',
  components: [ { type: 'body', parameters: [ { type: 'text', text: 'Alice' } ] } ]
})

// generic escape hatch (any supported outbound payload shape)
await sendMessage({
  messaging_product: 'whatsapp',
  to: '+15551234567',
  type: 'video',
  // send video by link (or { id: 'MEDIA_VIDEO_ID' })
  video: { link: 'https://cdn.example.com/teaser.mp4', caption: 'Check this out' },
  context: { message_id: 'wamid.INBOUND123' },
})
```

### Webhook Utilities Import

```ts
import { verifyWebhookSignature, parseWebhookPayload, createWebhookEventDispatcher } from 'wacapi'
```

### Common Errors

| Symptom | Cause | Fix |
|--------|-------|-----|
| ERR_REQUIRE_ESM when using require() | Project set to ESM (`"type":"module"`) but using CommonJS require | Switch to `import` syntax |
| Cannot find module 'wacapi' types | Old TypeScript version (<4.5) not supporting conditional exports | Upgrade TypeScript |
| Signature verification fails | Using wrong APP secret or modified raw body | Ensure raw body buffer (no JSON parse before signature check) |
| 400 code 2500 Unknown path components | Passed Business/WABA ID or bad token for phone number | List: `GET /{BUSINESS_ID}/phone_numbers?fields=id,display_phone_number` and use returned id |

### Troubleshooting: Graph API code 2500 (Unknown path components)

If you see an error like:

```
HTTP request failed: status 400 - Unknown path components: /123456789012345/messages | OAuthException | code 2500
```

This means the ID you used for `phoneNumberId` does not expose the `/messages` edge to your token.

Causes:
1. Using Business (WABA) ID instead of Phone Number ID.
2. Token not tied to business / missing required scopes.
3. Number setup incomplete.
4. Rare: Unsupported Graph version.

Fix steps:
```bash
curl -H "Authorization: Bearer $TOKEN" \
  "https://graph.facebook.com/v23.0/$BUSINESS_ID/phone_numbers?fields=id,display_phone_number,status"
```
Use `data[0].id` (or matching display_phone_number) as `phoneNumberId`.

Programmatic diagnosis:
```ts
import { diagnoseWhatsAppPathError } from 'wacapi'

try {
  await sendTextMessage({ to: '+15551234567', body: 'Hi' })
} catch (e) {
  const advice = diagnoseWhatsAppPathError(e, process.env.WHATSAPP_PHONE_ID)
  if (advice) console.error(advice)
}
```

---

## Direct Client Usage

```typescript
import { WhatsAppClient } from 'wacapi'

const client = new WhatsAppClient({
  accessToken: 'EAA...',
  phoneNumberId: '123456789012345',
})

// Send text
await client.sendText({
  to: '+15551234567',
  body: 'Hi there',
})

// Send an image directly by link (no upload step)
await client.sendImageByMediaId({
  to: '+15551234567',
  mediaLink: 'https://example.com/photo.jpg',
  caption: 'Look at this',
})

// Or: upload then send by id (if you need caching or want to re-use media ID)
const imageData = await fetch('https://example.com/photo.jpg').then(r => r.arrayBuffer())
const { id: mediaId } = await client.uploadMedia({ data: imageData, contentType: 'image/jpeg', filename: 'photo.jpg' })
await client.sendImageByMediaId({ to: '+15551234567', mediaId, caption: 'Uploaded variant' })
```

## Architecture Diagram (Mermaid)

```mermaid
flowchart LR
  A[User Code] -->|createClient| B[WhatsAppClient]
  B --> C[Retry/Timeout Logic]
  B --> D[MessagesModule]
  B --> E[MediaModule]
  B --> F[Webhook Parser]
  F --> G[Dispatcher]
  C -->|HTTP| H[(Meta Graph API)]
  D -->|messages| H
  E -->|media upload/download| H
  subgraph Webhook Flow
    H --> I[Inbound Webhook JSON]
    I --> F
    F --> G
  end
```

## Reliability: Retry, Timeouts & Hooks

Implemented reliability features:
- Exponential backoff with full jitter (default maxAttempts = 5, baseDelayMs = 250ms, capped at 4000ms)
- Automatic retry on 429 (rate limit) & 5xx responses, plus network / timeout errors
- Per-request timeout (default 10s) via AbortController
- Lightweight lifecycle hooks for instrumentation

Configure & observe:

```typescript
const client = createClient({
  accessToken: 'token',
  phoneNumberId: '123',
  retry: {
    maxAttempts: 5,
    // override retryOnStatus or retryOnError if desired
  },
  timeoutMs: 12_000,
  hooks: {
    onRequestStart: ({ method, url, attempt }) => {
      console.debug('[wacapi] start', method, url, 'attempt', attempt)
    },
    onRequestRetry: ({ attempt, nextDelayMs, error }) => {
      console.warn('[wacapi] retry', attempt, 'in', nextDelayMs, 'ms', error)
    },
    onRequestSuccess: ({ status, attempt }) => {
      console.log('[wacapi] success status', status, 'after attempts', attempt)
    },
    onRequestError: ({ error }) => {
      console.error('[wacapi] final error', error)
    },
  },
})
```

## Webhook Utilities (Implemented)

Signature (X-Hub-Signature-256) & challenge verification are included:

```typescript
import {
  verifyWebhookChallenge,
  verifyWebhookSignature,
  assertValidWebhookSignature,
  computeWebhookSignature,
  parseWebhookPayload,
} from 'wacapi'

// Challenge (GET)
const { valid, status, body } = verifyWebhookChallenge(req.query, process.env.WEBHOOK_VERIFY_TOKEN!)
if (!valid) return new Response(body, { status })
return new Response(body, { status }) // echo challenge

// Signature (POST)
const rawBody = await request.arrayBuffer()
const ok = await verifyWebhookSignature(process.env.APP_SECRET!, new Uint8Array(rawBody), request.headers.get('x-hub-signature-256'))
if (!ok) return new Response('Invalid signature', { status: 401 })

// Parse (basic placeholder – will expand with discriminated events)
const events = parseWebhookPayload(JSON.parse(new TextDecoder().decode(rawBody)))
```

## Event Parser & Dispatcher Example

```typescript
import {
  parseWebhookPayload,
  createWebhookEventDispatcher,
  verifyWebhookSignature,
} from 'wacapi'

const dispatcher = createWebhookEventDispatcher()

dispatcher
  .on('message:text', e => {
    console.log('text body', e.body)
  })
  .on('status', e => {
    console.log('delivery status', e.status, 'for', e.messageId)
  })
  .on('*', e => {
    // wildcard for logging / metrics
    console.debug('event', e.type)
  })

async function handleIncoming(req: Request) {
  const raw = await req.arrayBuffer()
  const sig = req.headers.get('x-hub-signature-256')
  const ok = await verifyWebhookSignature(process.env.APP_SECRET!, new Uint8Array(raw), sig)
  if (!ok) return new Response('Invalid signature', { status: 401 })
  const json = JSON.parse(new TextDecoder().decode(raw))
  const events = parseWebhookPayload(json)
  for (const ev of events) {
    await dispatcher.emit(ev)
  }
  return new Response('ok')
}
```

## Lightweight Runtime Guards (Initial)

Basic guards are exposed (outbound text payload & webhook event shape):

```typescript
import {
  isPhoneNumber,
  assertPhoneNumber,
  isSendTextParams,
  assertSendTextParams,
  isWebhookMessageEvent,
  assertWebhookMessageEvents,
  validateOutboundTextPayload,
} from 'wacapi'
```

These are intentionally minimal; richer discriminated unions for inbound events and additional outbound message builders are coming.

## Architecture Overview (Current State)

Layered (early alpha structure — further modularization planned):

- core/client: request orchestration, retry/timeout, auth header injection, module composition
- errors: error hierarchy (ValidationError, HTTPError, RateLimitError, TimeoutError, WebhookSignatureError)
- webhook: challenge + signature verification + parser (text/image/document/status) + dispatcher utilities
- types/guards: lightweight runtime validations & outbound payload checks
- modules/messages: outbound text / media message helpers (initial subset)
- modules/media: upload/download abstraction
- http/ (planned extraction): future dedicated transport layer

## Implemented Feature Matrix

| Area | Status |
|------|--------|
| Auth (Bearer) | ✅ |
| Graph version handling | ✅ (default v23.0) |
| Retry/backoff (429 + 5xx + network) | ✅ |
| Timeout / AbortController | ✅ |
| Hooks instrumentation | ✅ |
| Media upload/download | ✅ (basic) |
| Text / image / document send | ✅ (image/document: id or https link) |
| Audio / video / sticker send | ✅ (id or https link) |
| Interactive messages (list / buttons) send | ✅ |
| Reactions / location / contacts send | ✅ |
| Reply context (context.message_id) | ✅ (all outbound helpers) |
| Generic sendMessage escape hatch | ✅ |
| Error hierarchy | ✅ |
| Webhook challenge + signature verify | ✅ |
| Webhook payload parser | ✅ (text/image/document/status) |
| Template messages (outbound) | ✅ (initial support) |
| Runtime guards (initial) | ✅ (text + phone + webhook event) |
| Rate limit error surfacing | ✅ (retryAfter + resetAt parsing) |
| Modular messages/media extraction | ✅ |
| Event dispatcher | ✅ (in-memory) |
| Interactive (list / buttons) send | ✅ |
| Mark message read helper | ✅ |
| Inbound media events (audio/video/sticker) | ✅ |
| Inbound commerce order events | ✅ |
| Examples directory | ✅ (initial send text + upload+send image) |
| README architecture & diagram | ✅ |
| CHANGELOG | ✅ |
| Coverage thresholds | ✅ (script + CI task) |

## Roadmap

This section lists user-visible feature themes only. The full engineering backlog (including internal tooling, testing depth, and refactors) lives in [`todo.md`](./todo.md). Items below are intentionally high-level and non-exhaustive.

### Short-term
- Expanded outbound message types: interactive (buttons, lists), template, reactions, locations, contacts, stickers, audio
- Inbound webhook parsing: interactive replies, location, contacts, reactions (discriminated unions + guards)
- Public diagnostics improvements: consolidated `diagnoseError` helper wrapping `HTTPError` heuristics
- Additional examples: webhook server + dispatcher, media round trip, diagnostics usage

### Mid-term
- Pluggable fetch/transport adapters (Node/Bun/edge runtimes)
- Integration test harness (optional live Graph sandbox)
- Enhanced resilience: enriched rate limit metadata, idempotency key support
- Event dispatcher extensibility hooks & structured metrics integration

### Long-term
- Optional schema-driven validation layer (Zod / JSON Schema)
- Advanced adaptive backoff & circuit breaker strategies
- CLI helper (send test message, verify webhook signature locally)
- Mock / simulation mode for offline development
## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT
