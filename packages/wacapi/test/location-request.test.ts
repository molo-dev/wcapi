import { expect, test } from 'bun:test'
import {
	createClient,
	MessagesModule,
	sendLocationRequestMessage,
	setDefaultClient,
} from '../src/index.js'

function mkClient(capture: { body?: any; url?: string }) {
	const client = createClient({
		accessToken: 'TEST',
		phoneNumberId: '1234567890',
		fetchImpl: (async (input: RequestInfo | URL, init?: RequestInit) => {
			const url = input.toString()
			if (url.includes('/messages')) {
				capture.url = url
				capture.body = JSON.parse(init?.body as string)
				return new Response(JSON.stringify({ success: true }), { status: 200 })
			}
			return new Response(JSON.stringify({ ok: true }), { status: 200 })
		}) as unknown as typeof fetch,
	})
	setDefaultClient(client)
	return client
}

test('sendLocationRequest via module constructs correct payload', async () => {
	const capture: { body?: any; url?: string } = {}
	const client = mkClient(capture)
	await new MessagesModule(client).sendLocationRequest({
		to: '+15551234567',
		bodyText: 'Please share your location',
	})
	expect(capture.url).toMatch(/v23\.0\/1234567890\/messages$/)
	expect(capture.body).toMatchObject({
		messaging_product: 'whatsapp',
		to: '+15551234567',
		type: 'interactive',
		interactive: {
			type: 'location_request_message',
			body: {
				text: 'Please share your location',
			},
			action: {
				name: 'send_location',
			},
		},
	})
})

test('sendLocationRequest with reply context', async () => {
	const capture: { body?: any; url?: string } = {}
	const client = mkClient(capture)
	await new MessagesModule(client).sendLocationRequest({
		to: '+15551234567',
		bodyText: 'Please share your current location',
		replyToMessageId: 'wamid.ORIGINAL_MESSAGE',
	})
	expect(capture.body).toMatchObject({
		messaging_product: 'whatsapp',
		to: '+15551234567',
		type: 'interactive',
		interactive: {
			type: 'location_request_message',
			body: {
				text: 'Please share your current location',
			},
			action: {
				name: 'send_location',
			},
		},
		context: {
			message_id: 'wamid.ORIGINAL_MESSAGE',
		},
	})
})

test('sendLocationRequestMessage convenience function', async () => {
	const capture: { body?: any; url?: string } = {}
	mkClient(capture)
	await sendLocationRequestMessage({
		to: '+15551234567',
		bodyText: 'Could you please share your location?',
	})
	expect(capture.body).toMatchObject({
		type: 'interactive',
		interactive: {
			type: 'location_request_message',
			body: {
				text: 'Could you please share your location?',
			},
			action: {
				name: 'send_location',
			},
		},
	})
})

test('sendLocationRequest requires bodyText', async () => {
	const client = mkClient({})
	await expect(
		new MessagesModule(client).sendLocationRequest({
			to: '+15551234567',
			bodyText: '',
		}),
	).rejects.toHaveProperty('code', 'VALIDATION')
})

test('sendLocationRequest requires valid recipient', async () => {
	const client = mkClient({})
	await expect(
		new MessagesModule(client).sendLocationRequest({
			to: '',
			bodyText: 'Please share your location',
		}),
	).rejects.toHaveProperty('code', 'VALIDATION')
})
