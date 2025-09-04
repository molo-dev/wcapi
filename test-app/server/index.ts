import cors from 'cors'
import { EventEmitter } from 'events'
import type { NextFunction, Request, Response } from 'express'
import express from 'express'
import {
	createClient,
	parseWebhookPayload,
	type SendInteractiveButtonsParams,
	type SendInteractiveListParams,
	type SendTypingIndicatorParams,
	sendDocumentMessage,
	sendImageMessage,
	sendInteractiveListMessage,
	sendInteractiveReplyButtonsMessage,
	sendTextMessage,
	sendTypingIndicator,
	uploadMedia,
	type WebhookEvent,
} from 'wacapi'

const app = express()
const port = Number(process.env.DEMO_SERVER_PORT || 9002)
const host = process.env.DEMO_SERVER_HOST || '0.0.0.0'

// Server-side WhatsApp credentials (DO NOT expose client-side)
const accessToken = process.env.WHATSAPP_ACCESS_TOKEN
const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID

const client =
	accessToken && phoneNumberId
		? createClient({ accessToken, phoneNumberId })
		: undefined

if (!client) {
	console.warn(
		'[wacapi-demo] Missing WHATSAPP_ACCESS_TOKEN and/or WHATSAPP_PHONE_NUMBER_ID env vars; outbound send endpoints disabled.',
	)
}

// Optional key to protect non-secret /env metadata (defense-in-depth, avoids casual scraping)
const envEndpointKey = process.env.DEMO_ENV_KEY || undefined

// For demo: allow all origins (lock down in prod)
app.use(cors())
app.use(express.json({ limit: '2mb' }))

// Basic request id + logging middleware
let requestCounter = 0
app.use((req: Request, res: Response, next: NextFunction) => {
	const id = ++requestCounter
	const start = process.hrtime.bigint()
	;(req as any)._reqId = id
	const meta = {
		id,
		method: req.method,
		path: req.path,
		ip: req.ip,
		ua: req.get('user-agent'),
	}
	console.log('[req:start]', JSON.stringify(meta))
	res.on('finish', () => {
		const durMs = Number(process.hrtime.bigint() - start) / 1_000_000
		console.log(
			'[req:done]',
			JSON.stringify({ id, status: res.statusCode, durMs: +durMs.toFixed(2) }),
		)
	})
	next()
})

function logDebug(event: string, data: Record<string, unknown> = {}) {
	console.log('[debug]', JSON.stringify({ event, ...data }))
}

// In-memory event bus for SSE
const eventBus = new EventEmitter()

app.get('/', (req: Request, res: Response) => {
	logDebug('root', { id: (req as any)._reqId })
	res.send('wacapi demo server is running. Use /events for SSE.')
})

// Basic GET webhook handler (Meta validation could be added here if needed)
app.get('/webhook', (req: Request, res: Response) => {
	logDebug('webhook.get', { id: (req as any)._reqId })
	res.send('wacapi demo server is running. Use /events for SSE.')
})

// Safe environment exposure (do NOT include access token)
app.get('/env', (req: Request, res: Response) => {
	if (envEndpointKey) {
		const provided =
			req.get('x-env-key') ||
			(req.get('authorization') || '').replace(/^Bearer\s+/i, '')
		if (provided !== envEndpointKey) {
			logDebug('env.unauthorized', { id: (req as any)._reqId })
			return res.status(401).json({ error: 'unauthorized' })
		}
	}
	logDebug('env.success', {
		id: (req as any)._reqId,
		protected: Boolean(envEndpointKey),
	})
	res.json({
		phoneNumberId: phoneNumberId || null,
		version: '1',
		protected: Boolean(envEndpointKey),
	})
})
// SSE endpoint for client to receive webhook events
app.get('/events', (req: Request, res: Response) => {
	logDebug('events.subscribe', { id: (req as any)._reqId })
	res.setHeader('Content-Type', 'text/event-stream')
	res.setHeader('Cache-Control', 'no-cache')
	res.setHeader('Connection', 'keep-alive')
	res.flushHeaders()

	const onEvent = (event: { event: WebhookEvent; ts: number }) => {
		res.write(`data: ${JSON.stringify(event)}\n\n`)
	}
	eventBus.on('webhook', onEvent)

	req.on('close', () => {
		eventBus.off('webhook', onEvent)
		logDebug('events.disconnect', { id: (req as any)._reqId })
	})
})

// Webhook endpoint (POST from WhatsApp)
app.post('/api/whatsapp', async (req: Request, res: Response) => {
	logDebug('webhook.post.received', { id: (req as any)._reqId })
	// log the payload for debugging as 2 space json indented string

	console.log(
		'Received /api/whatsapp payload:',
		JSON.stringify(req.body, null, 2),
	)
	try {
		const events = parseWebhookPayload(req.body)
		for (const event of events) {
			if (event.type === 'message:text') {
				const message = event as WebhookEvent & { type: 'message:text' }
				await sendTypingIndicator(
					{ messageId: message.messageId, markRead: true },
					client,
				)
				// async sleep(5 seconds) to simulate typing
				await new Promise((resolve) => setTimeout(resolve, 5000))
				await sendTextMessage(
					{ to: message.from, body: `You said: ${message.body}` },
					client,
				)
			}
			eventBus.emit('webhook', { event, ts: Date.now() })
		}
		logDebug('webhook.post.emitted', {
			id: (req as any)._reqId,
			count: events.length,
		})
		res.status(200).json({ received: true, count: events.length })
	} catch (e) {
		logDebug('webhook.post.error', {
			id: (req as any)._reqId,
			error: String(e),
		})
		res.status(400).json({ error: String(e) })
	}
})

// Outbound messaging (proxy to avoid exposing token)
app.post('/api/send/text', async (req: Request, res: Response) => {
	if (!client)
		return res
			.status(503)
			.json({ error: 'Server not configured for outbound messaging' })
	const { to, body } = req.body || {}
	if (!to || !body) return res.status(400).json({ error: 'Missing to/body' })
	try {
		const result = await sendTextMessage({ to, body }, client)
		logDebug('send.text.success', { id: (req as any)._reqId, to })
		res.json({ ok: true, result })
	} catch (e) {
		logDebug('send.text.error', {
			id: (req as any)._reqId,
			to,
			error: String(e),
		})
		res.status(500).json({ error: String(e) })
	}
})

async function fetchBinary(url: string) {
	const r = await fetch(url)
	if (!r.ok) throw new Error(`Fetch failed: ${r.status}`)
	const contentType =
		r.headers.get('content-type') || 'application/octet-stream'
	const ab = await r.arrayBuffer()
	return { ab, contentType }
}

app.post('/api/send/image', async (req: Request, res: Response) => {
	if (!client)
		return res
			.status(503)
			.json({ error: 'Server not configured for outbound messaging' })
	const { to, url, caption } = req.body || {}
	if (!to || !url) return res.status(400).json({ error: 'Missing to/url' })
	try {
		const { ab, contentType } = await fetchBinary(url)
		if (!contentType.startsWith('image/'))
			return res
				.status(400)
				.json({ error: `Not an image content-type: ${contentType}` })
		const { id: mediaId } = await uploadMedia(
			{ data: ab, contentType, filename: 'image' },
			client,
		)
		const result = await sendImageMessage(
			{ to, mediaId: mediaId as any, caption },
			client,
		)
		logDebug('send.image.success', { id: (req as any)._reqId, to, mediaId })
		res.json({ ok: true, mediaId, result })
	} catch (e) {
		logDebug('send.image.error', {
			id: (req as any)._reqId,
			to,
			error: String(e),
		})
		res.status(500).json({ error: String(e) })
	}
})

app.post('/api/send/document', async (req: Request, res: Response) => {
	if (!client)
		return res
			.status(503)
			.json({ error: 'Server not configured for outbound messaging' })
	const { to, url, caption, filename = 'document' } = req.body || {}
	if (!to || !url) return res.status(400).json({ error: 'Missing to/url' })
	try {
		const { ab, contentType } = await fetchBinary(url)
		const { id: mediaId } = await uploadMedia(
			{ data: ab, contentType, filename },
			client,
		)
		const result = await sendDocumentMessage(
			{ to, mediaId: mediaId as any, caption, filename },
			client,
		)
		logDebug('send.document.success', { id: (req as any)._reqId, to, mediaId })
		res.json({ ok: true, mediaId, result })
	} catch (e) {
		logDebug('send.document.error', {
			id: (req as any)._reqId,
			to,
			error: String(e),
		})
		res.status(500).json({ error: String(e) })
	}
})

app.post('/api/send/interactive/list', async (req: Request, res: Response) => {
	if (!client)
		return res
			.status(503)
			.json({ error: 'Server not configured for outbound messaging' })
	const { to, body, buttonText, rows, footerText } = req.body || {}
	if (!to || !body || !buttonText || !Array.isArray(rows) || !rows.length) {
		return res.status(400).json({ error: 'Missing to/body/buttonText/rows' })
	}
	try {
		const result = await sendInteractiveListMessage(
			{ to, body, buttonText, rows, footerText },
			client,
		)
		logDebug('send.interactive.list.success', {
			id: (req as any)._reqId,
			to,
			rows: rows.length,
		})
		res.json({ ok: true, result })
	} catch (e) {
		logDebug('send.interactive.list.error', {
			id: (req as any)._reqId,
			to,
			error: String(e),
		})
		res.status(500).json({ error: String(e) })
	}
})

app.post(
	'/api/send/interactive/buttons',
	async (req: Request, res: Response) => {
		if (!client)
			return res
				.status(503)
				.json({ error: 'Server not configured for outbound messaging' })
		const { to, body, buttons, footerText } = req.body || {}
		if (!to || !body || !Array.isArray(buttons) || !buttons.length) {
			return res.status(400).json({ error: 'Missing to/body/buttons' })
		}
		try {
			const params = { to, bodyText: body, buttons, footerText }
			const result = await sendInteractiveReplyButtonsMessage(params, client)
			logDebug('send.interactive.buttons.success', {
				id: (req as any)._reqId,
				to,
				buttons: buttons.length,
			})
			res.json({ ok: true, result })
		} catch (e) {
			logDebug('send.interactive.buttons.error', {
				id: (req as any)._reqId,
				to,
				error: String(e),
			})
			res.status(500).json({ error: String(e) })
		}
	},
)

// Health check
app.get('/health', (req: Request, res: Response) => {
	logDebug('health', { id: (req as any)._reqId })
	res.send('ok')
})

app.listen(port, host, () => {
	console.log(`wacapi demo server listening on http://${host}:${port}`)
})
