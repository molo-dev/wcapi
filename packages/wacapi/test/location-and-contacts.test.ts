import { expect, test } from 'bun:test'
import { createClient, MessagesModule } from '../src/index.js'

function mkClient(capture: { url?: string; body?: any }) {
	return createClient({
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
}

test('sendLocation constructs payload', async () => {
	const capture: { url?: string; body?: any } = {}
	const client = mkClient(capture)
	await new MessagesModule(client).sendLocation({
		to: '+15551234567',
		latitude: 37.7749,
		longitude: -122.4194,
		name: 'SF',
		address: 'San Francisco, CA',
	})
	expect(capture.url).toMatch(/v23\.0\/1234567890\/messages$/)
	expect(capture.body).toMatchObject({
		messaging_product: 'whatsapp',
		to: '+15551234567',
		type: 'location',
		location: {
			latitude: 37.7749,
			longitude: -122.4194,
			name: 'SF',
			address: 'San Francisco, CA',
		},
	})
})

test('sendContacts constructs payload', async () => {
	const capture: { url?: string; body?: any } = {}
	const client = mkClient(capture)
	await new MessagesModule(client).sendContacts({
		to: '+15551234567',
		contacts: [
			{
				name: { formatted_name: 'Alice Example', first_name: 'Alice' },
				phones: [{ phone: '+15550001111', type: 'CELL' }],
				emails: [{ email: 'alice@example.test', type: 'WORK' }],
			},
		],
	})
	expect(capture.body).toMatchObject({
		type: 'contacts',
		contacts: [
			{
				name: { formatted_name: 'Alice Example', first_name: 'Alice' },
				phones: [{ phone: '+15550001111', type: 'CELL' }],
				emails: [{ email: 'alice@example.test', type: 'WORK' }],
			},
		],
	})
})

test('sendContacts requires at least one contact', async () => {
	const client = mkClient({})
	await expect(
		new MessagesModule(client).sendContacts({
			to: '+15551234567',
			contacts: [],
		}),
	).rejects.toHaveProperty('code', 'VALIDATION')
})

test('sendLocation latitude bounds', async () => {
	const client = mkClient({})
	await expect(
		new MessagesModule(client).sendLocation({
			to: '+15551234567',
			latitude: 123, // invalid
			longitude: 10,
		}),
	).rejects.toHaveProperty('code', 'VALIDATION')
})
