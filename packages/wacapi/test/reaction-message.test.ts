import { expect, test } from 'bun:test'
import { createClient, MessagesModule } from '../src/index.js'

function mkClient(capture: { body?: any; url?: string }) {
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

test('sendReaction builds expected payload', async () => {
	const capture: { body?: any; url?: string } = {}
	const client = mkClient(capture)
	await new MessagesModule(client).sendReaction({
		to: '+15551234567',
		messageId: 'wamid.ORIGINAL',
		emoji: '👍',
	})
	expect(capture.url).toMatch(/v23\.0\/1234567890\/messages$/)
	expect(capture.body).toMatchObject({
		messaging_product: 'whatsapp',
		to: '+15551234567',
		type: 'reaction',
		reaction: { message_id: 'wamid.ORIGINAL', emoji: '👍' },
	})
})

test('sendReaction requires emoji', async () => {
	const client = mkClient({})
	await expect(
		new MessagesModule(client).sendReaction({
			to: '+15551234567',
			messageId: 'wamid.ORIGINAL',
			emoji: '',
		}),
	).rejects.toHaveProperty('code', 'VALIDATION')
})
