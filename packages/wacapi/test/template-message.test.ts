import { expect, test } from 'bun:test'
import {
	createClient,
	sendTemplateMessage,
	setDefaultClient,
} from '../src/index.js'

function mkClient(capture: { body?: any }) {
	const client = createClient({
		accessToken: 'TEST',
		phoneNumberId: '1234567890',
		fetchImpl: (async (_input: RequestInfo | URL, init?: RequestInit) => {
			if (init?.body) capture.body = JSON.parse(init.body as string)
			return new Response(JSON.stringify({ ok: true }), { status: 200 })
		}) as unknown as typeof fetch,
	})
	setDefaultClient(client)
	return client
}

test('sendTemplateMessage minimal body variables', async () => {
	const cap: { body?: any } = {}
	mkClient(cap)
	await sendTemplateMessage({
		to: '+15550009',
		name: 'order_update',
		language: 'en_US',
		components: [
			{ type: 'body', parameters: [{ type: 'text', text: 'Alice' }] },
		],
	})
	expect(cap.body).toMatchObject({
		type: 'template',
		template: { name: 'order_update', language: { code: 'en_US' } },
	})
})

test('sendTemplateMessage header media + reply context', async () => {
	const cap: { body?: any } = {}
	mkClient(cap)
	await sendTemplateMessage({
		to: '+15550010',
		name: 'promo_banner',
		language: 'en_US',
		replyToMessageId: 'wamid.ABC',
		components: [
			{
				type: 'header',
				parameters: [{ type: 'image', image: { id: 'IMG1' } }],
			},
			{ type: 'body', parameters: [{ type: 'text', text: 'Bob' }] },
		],
	})
	expect(cap.body.context).toEqual({ message_id: 'wamid.ABC' })
})

test('invalid template name rejected', async () => {
	const cap: { body?: any } = {}
	mkClient(cap)
	await expect(
		sendTemplateMessage({
			to: '+15550011',
			name: 'Bad Name',
			language: 'en_US',
		}),
	).rejects.toThrow(/Template name must be lowercase/)
})
