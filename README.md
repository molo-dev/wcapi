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

// Upload & send an image
const imageData = await fetch('https://example.com/photo.jpg').then(r => r.arrayBuffer())
const { id: mediaId } = await client.uploadMedia({
  data: imageData,
  contentType: 'image/jpeg',
  filename: 'photo.jpg',
})
await client.sendImageByMediaId({
  to: '+15551234567',
  mediaId,
  caption: 'Look at this',
})
```

## Retry, Timeouts & Hooks (Preview)

All requests use:
- Exponential backoff with jitter (default maxAttempts=5)
- Timeout (default 10s)
- Automatic retry on 429 & 5xx

You can supply hooks:

```typescript
const client = createClient({
  accessToken: 'token',
  phoneNumberId: '123',
  hooks: {
    onRequestStart: ({ method, url, attempt }) => {
      console.debug('start', method, url, attempt)
    },
    onRequestRetry: ({ attempt, nextDelayMs, error }) => {
      console.warn('retry', attempt, nextDelayMs, error)
    },
    onRequestSuccess: ({ status, attempt }) => {
      console.log('success', status, 'after attempts', attempt)
    },
    onRequestError: ({ error }) => {
      console.error('error', error)
    },
  },
})
```

## Roadmap (Extract)

- Webhook signature verification & parser
- Expanded message types (templates, interactive)
- Enhanced error classification
- Optional schema validation layer
- Metrics / instrumentation helpers

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT
