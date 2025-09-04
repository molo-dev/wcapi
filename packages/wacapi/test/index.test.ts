import { expect, test } from 'bun:test'
import {
	computeWebhookSignature,
	createClient,
	MessagesModule,
	parseWebhookPayload,
	sendTextMessage,
	setDefaultClient,
	verifyWebhookChallenge,
	verifyWebhookSignature,
	type WebhookEvent,
} from '../src/index.js'

type FetchLike = (
	input: RequestInfo | URL,
	init?: RequestInit,
) => Promise<Response>

test('client instantiation does not throw with minimal config', () => {
	const client = createClient({
		accessToken: 'TEST_TOKEN',
		phoneNumberId: '1234567890',
	})
	setDefaultClient(client)
	expect(client).toBeTruthy()
})

test('sendTextMessage throws validation error for bad phone', async () => {
	const client = createClient({
		accessToken: 'TEST_TOKEN',
		phoneNumberId: '1234567890',
	})
	setDefaultClient(client)
	await expect(
		sendTextMessage({ to: 'INVALID', body: 'Hi' }),
	).rejects.toHaveProperty('code', 'VALIDATION')
})

test('verifyWebhookChallenge success path', () => {
	const res = verifyWebhookChallenge(
		{
			'hub.mode': 'subscribe',
			'hub.challenge': 'XYZ',
			'hub.verify_token': 'SECRET',
		},
		'SECRET',
	)
	expect(res.valid).toBe(true)
	expect(res.body).toBe('XYZ')
})

test('verifyWebhookChallenge failure path', () => {
	const res = verifyWebhookChallenge(
		{
			'hub.mode': 'subscribe',
			'hub.challenge': 'XYZ',
			'hub.verify_token': 'WRONG',
		},
		'SECRET',
	)
	expect(res.valid).toBe(false)
	expect(res.status).toBe(403)
})

test('webhook signature verification round trip', async () => {
	const appSecret = 'shhh'
	const body = JSON.stringify({ hello: 'world' })
	const sig = await computeWebhookSignature(appSecret, body)
	const ok = await verifyWebhookSignature(appSecret, body, sig)
	expect(ok).toBe(true)
})

test('webhook signature negative case', async () => {
	const appSecret = 'one'
	const body = JSON.stringify({ hello: 'world' })
	const sig = await computeWebhookSignature('different', body)
	const ok = await verifyWebhookSignature(appSecret, body, sig)
	expect(ok).toBe(false)
})

test('webhook parser produces typed events (text + status)', () => {
	const payload = {
		object: 'whatsapp_business_account',
		entry: [
			{
				changes: [
					{
						value: {
							messages: [
								{
									id: 'wamid.123',
									from: '15551234567',
									type: 'text',
									text: { body: 'Hello' },
								},
							],
							statuses: [
								{
									id: 'wamid.123',
									status: 'delivered',
									timestamp: '1700000000',
									recipient_id: '15557654321',
								},
							],
						},
					},
				],
			},
		],
	}
	const events = parseWebhookPayload(payload)
	const types = events.map((e) => e.type).sort()
	expect(types).toEqual(['message:text', 'status'])
	const isMessageTextEvent = (
		e: WebhookEvent,
	): e is Extract<WebhookEvent, { type: 'message:text' }> =>
		e.type === 'message:text'
	const textEvent = events.find(isMessageTextEvent)
	expect(textEvent?.body).toBe('Hello')
})

test('retry on 429 then succeed (rate limit headers)', async () => {
	let attempt = 0
	const fetchImpl: FetchLike = async () => {
		attempt++
		if (attempt === 1) {
			return new Response(JSON.stringify({ error: 'rate limited' }), {
				status: 429,
				headers: {
					'Retry-After': '0', // immediate retry
					'X-RateLimit-Reset': `${Math.floor(Date.now() / 1000) + 60}`,
				},
			})
		}
		return new Response(JSON.stringify({ ok: true }), { status: 200 })
	}
	let retriesObserved = 0
	const client = createClient({
		accessToken: 'TEST_TOKEN',
		phoneNumberId: '1234567890',
		fetchImpl: fetchImpl as unknown as typeof fetch,
		hooks: {
			onRequestRetry: () => {
				retriesObserved++
			},
		},
	})
	const res = await client.sendText({ to: '+15551230000', body: 'Hi' })
	expect(retriesObserved).toBe(1)
	expect(res).toHaveProperty('ok', true)
})

test('retry on 500 then succeed', async () => {
	let attempt = 0
	const fetchImpl: FetchLike = async () => {
		attempt++
		if (attempt === 1) {
			return new Response(JSON.stringify({ err: 'temporary' }), { status: 500 })
		}
		return new Response(JSON.stringify({ ok: true }), { status: 200 })
	}
	const client = createClient({
		accessToken: 'TEST_TOKEN',
		phoneNumberId: '1234567890',
		fetchImpl: fetchImpl as unknown as typeof fetch,
	})
	const res = await client.sendText({ to: '+15551230001', body: 'Hi' })
	expect(res).toHaveProperty('ok', true)
})

test('timeout path produces TimeoutError then stops (maxAttempts=1)', async () => {
	const fetchImpl: FetchLike = (_input, init) =>
		new Promise<Response>((_resolve, reject) => {
			const signal = init?.signal
			if (signal) {
				if (signal.aborted) {
					return reject(new DOMException('Aborted', 'AbortError'))
				}
				signal.addEventListener(
					'abort',
					() => {
						reject(new DOMException('Aborted', 'AbortError'))
					},
					{ once: true },
				)
			}
			// Never resolve
		})
	const client = createClient({
		accessToken: 'TEST_TOKEN',
		phoneNumberId: '1234567890',
		fetchImpl: fetchImpl as unknown as typeof fetch,
		timeoutMs: 50,
		retry: { maxAttempts: 1 },
	})
	await expect(
		client.sendText({ to: '+15551239999', body: 'Hi' }),
	).rejects.toHaveProperty('code', 'TIMEOUT')
})

test('sendImageByMediaId forms correct payload', async () => {
	let captured: Record<string, unknown> | undefined
	const fetchImpl: FetchLike = async (input, init) => {
		const url = input.toString()
		if (url.includes('/messages')) {
			expect(init?.method).toBe('POST')
			expect(init?.headers).toHaveProperty('Content-Type', 'application/json')
			captured = JSON.parse(init?.body as string) as Record<string, unknown>
			return new Response(JSON.stringify({ ok: true }), { status: 200 })
		}
		return new Response(JSON.stringify({}), { status: 200 })
	}
	const client = createClient({
		accessToken: 'TEST_TOKEN',
		phoneNumberId: '1234567890',
		fetchImpl: fetchImpl as unknown as typeof fetch,
	})
	const res = await client.sendImageByMediaId({
		to: '+15551230002',
		mediaId: 'MEDIA123',
		caption: 'Cap',
	})
	expect(res).toHaveProperty('ok', true)
	expect(captured).toBeTruthy()
	const imgPayload = captured as Record<string, unknown>
	expect(imgPayload.messaging_product).toBe('whatsapp')
	expect(imgPayload.type).toBe('image')
	expect(imgPayload.image).toEqual({ id: 'MEDIA123', caption: 'Cap' })
})

test('sendImageByMediaId supports link alternative', async () => {
	let captured: Record<string, unknown> | undefined
	const fetchImpl: FetchLike = async (input, init) => {
		if (input.toString().includes('/messages')) {
			captured = JSON.parse(init?.body as string) as Record<string, unknown>
			return new Response(JSON.stringify({ ok: true }), { status: 200 })
		}
		return new Response(JSON.stringify({}), { status: 200 })
	}
	const client = createClient({
		accessToken: 'TEST_TOKEN',
		phoneNumberId: '1234567890',
		fetchImpl: fetchImpl as unknown as typeof fetch,
	})
	await client.sendImageByMediaId({
		to: '+15551230002',
		// pass link instead of id using extended param (mediaLink)
		mediaId: undefined as any,
		mediaLink: 'https://example.com/img.jpg' as any,
		caption: 'Cap',
	} as any)
	expect(captured).toBeTruthy()
	const imgPayload = captured as Record<string, unknown>
	expect(imgPayload.type).toBe('image')
	expect(imgPayload.image).toEqual({
		link: 'https://example.com/img.jpg',
		caption: 'Cap',
	})
})

test('sendDocumentByMediaId forms correct payload', async () => {
	let captured: Record<string, unknown> | undefined
	const fetchImpl: FetchLike = async (input, init) => {
		if (input.toString().includes('/messages')) {
			captured = JSON.parse(init?.body as string) as Record<string, unknown>
			return new Response(JSON.stringify({ ok: true }), { status: 200 })
		}
		return new Response(JSON.stringify({}), { status: 200 })
	}
	const client = createClient({
		accessToken: 'TEST_TOKEN',
		phoneNumberId: '1234567890',
		fetchImpl: fetchImpl as unknown as typeof fetch,
	})
	await client.sendDocumentByMediaId({
		to: '+15551230003',
		mediaId: 'DOC123',
		filename: 'file.pdf',
		caption: 'DocCap',
	})
	expect(captured).toBeTruthy()
	const docPayload = captured as Record<string, unknown>
	expect(docPayload.type).toBe('document')
	expect(docPayload.document).toEqual({
		id: 'DOC123',
		caption: 'DocCap',
		filename: 'file.pdf',
	})
})

test('sendDocumentByMediaId supports link alternative', async () => {
	let captured: Record<string, unknown> | undefined
	const fetchImpl: FetchLike = async (input, init) => {
		if (input.toString().includes('/messages')) {
			captured = JSON.parse(init?.body as string) as Record<string, unknown>
			return new Response(JSON.stringify({ ok: true }), { status: 200 })
		}
		return new Response(JSON.stringify({}), { status: 200 })
	}
	const client = createClient({
		accessToken: 'TEST_TOKEN',
		phoneNumberId: '1234567890',
		fetchImpl: fetchImpl as unknown as typeof fetch,
	})
	await client.sendDocumentByMediaId({
		to: '+15551230003',
		mediaId: undefined as any,
		mediaLink: 'https://cdn.example.com/file.pdf' as any,
		filename: 'file.pdf',
		caption: 'DocCap',
	} as any)
	expect(captured).toBeTruthy()
	const docPayload = captured as Record<string, unknown>
	expect(docPayload.type).toBe('document')
	expect(docPayload.document).toEqual({
		link: 'https://cdn.example.com/file.pdf',
		caption: 'DocCap',
		filename: 'file.pdf',
	})
})

test('message path does not duplicate version prefix', async () => {
	let observedUrl: string | undefined
	const fetchImpl: FetchLike = async (input) => {
		const u = input.toString()
		if (u.includes('/messages')) {
			observedUrl = u
			return new Response(JSON.stringify({ ok: true }), { status: 200 })
		}
		return new Response(JSON.stringify({}), { status: 200 })
	}
	const client = createClient({
		accessToken: 'TEST_TOKEN',
		phoneNumberId: '1234567890',
		fetchImpl: fetchImpl as unknown as typeof fetch,
	})
	await client.sendText({ to: '+15551112222', body: 'Hello' })
	expect(observedUrl).toBeDefined()
	const occurrences = (observedUrl?.match(/\/v23\.0\//g) || []).length
	expect(occurrences).toBe(1)
	expect(observedUrl).toMatch(/v23\.0\/1234567890\/messages$/)
})

test('interactive list payload basic smoke', async () => {
	const fetchImpl: FetchLike = async () =>
		new Response(JSON.stringify({ ok: true }), { status: 200 })
	const client = createClient({
		accessToken: 'TEST_TOKEN',
		phoneNumberId: '1234567890',
		fetchImpl: fetchImpl as unknown as typeof fetch,
	})
	const messages = new MessagesModule(client)
	interface PostJsonCapable {
		postJson: (url: string, payload: unknown) => Promise<unknown>
	}
	const sent: unknown[] = []
	;(client as unknown as PostJsonCapable).postJson = async (
		_url: string,
		payload: unknown,
	) => {
		sent.push(payload)
		return { ok: true }
	}
	await messages.sendInteractiveList({
		to: '+15551234567',
		bodyText: 'Pick an item',
		buttonText: 'Open',
		sections: [{ title: 'Section A', rows: [{ id: 'a1', title: 'Alpha' }] }],
	})
	expect(sent[0]).toMatchObject({
		interactive: {
			type: 'list',
			action: { sections: [{ rows: [{ id: 'a1', title: 'Alpha' }] }] },
		},
	})
})

test('interactive buttons payload basic smoke', async () => {
	const fetchImpl: FetchLike = async () =>
		new Response(JSON.stringify({ ok: true }), { status: 200 })
	const client = createClient({
		accessToken: 'TEST_TOKEN',
		phoneNumberId: '1234567890',
		fetchImpl: fetchImpl as unknown as typeof fetch,
	})
	const messages = new MessagesModule(client)
	interface PostJsonCapable {
		postJson: (url: string, payload: unknown) => Promise<unknown>
	}
	const sent: unknown[] = []
	;(client as unknown as PostJsonCapable).postJson = async (
		_url: string,
		payload: unknown,
	) => {
		sent.push(payload)
		return { ok: true }
	}
	await messages.sendInteractiveButtons({
		to: '+15551234567',
		bodyText: 'Confirm?',
		buttons: [
			{ id: 'yes', title: 'Yes' },
			{ id: 'no', title: 'No' },
		],
	})
	expect(sent[0]).toMatchObject({
		interactive: {
			type: 'button',
			action: { buttons: [{ reply: { id: 'yes' } }, { reply: { id: 'no' } }] },
		},
	})
})
