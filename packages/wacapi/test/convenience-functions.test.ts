import { expect, test } from 'bun:test'
import {
	createClient,
	sendContactsMessage,
	sendLocationMessage,
	sendLocationRequestMessage,
	sendReactionMessage,
	setDefaultClient,
} from '../src/index.js'

function mkClient(capture: { body?: any; url?: string }) {
	const client = createClient({
		accessToken: 'X',
		phoneNumberId: '1234567890',
		fetchImpl: (async (input: RequestInfo | URL, init?: RequestInit) => {
			const url = input.toString()
			if (url.includes('/messages')) {
				capture.url = url
				capture.body = JSON.parse(init?.body as string)
				return new Response(JSON.stringify({ ok: true }), { status: 200 })
			}
			return new Response(JSON.stringify({ ok: true }), { status: 200 })
		}) as unknown as typeof fetch,
	})
	setDefaultClient(client)
	return client
}

test('sendReactionMessage convenience', async () => {
	const capture: { body?: any; url?: string } = {}
	mkClient(capture)
	await sendReactionMessage({
		to: '+15551230000',
		messageId: 'wamid.1',
		emoji: '🔥',
	})
	expect(capture.body).toMatchObject({
		type: 'reaction',
		reaction: { message_id: 'wamid.1', emoji: '🔥' },
	})
})

test('sendLocationMessage convenience', async () => {
	const capture: { body?: any; url?: string } = {}
	mkClient(capture)
	await sendLocationMessage({
		to: '+15551230001',
		latitude: 1.23,
		longitude: 4.56,
		name: 'Point',
	})
	expect(capture.body).toMatchObject({
		type: 'location',
		location: { latitude: 1.23, longitude: 4.56 },
	})
})

test('sendContactsMessage convenience', async () => {
	const capture: { body?: any; url?: string } = {}
	mkClient(capture)
	await sendContactsMessage({
		to: '+15551230002',
		contacts: [{ name: { formatted_name: 'Bob' } }],
	})
	expect(capture.body).toMatchObject({
		type: 'contacts',
		contacts: [{ name: { formatted_name: 'Bob' } }],
	})
})

test('sendLocationRequestMessage convenience', async () => {
	const capture: { body?: any; url?: string } = {}
	mkClient(capture)
	await sendLocationRequestMessage({
		to: '+15551230003',
		bodyText: 'Please share your location',
	})
	expect(capture.body).toMatchObject({
		type: 'interactive',
		interactive: {
			type: 'location_request_message',
			body: { text: 'Please share your location' },
			action: { name: 'send_location' },
		},
	})
})
