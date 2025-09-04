import { expect, test } from 'bun:test'
import { createClient } from '../src/index.js'

// Test that typing indicator payload posts correctly with optional markRead flag

interface TypingIndicatorRequestPayload {
	messaging_product: 'whatsapp'
	message_id: string
	typing_indicator: { type: string }
	status?: 'read'
}

type FetchLike = (
	input: RequestInfo | URL,
	init?: RequestInit,
) => Promise<Response>

test('sendTypingIndicator basic', async () => {
	let capturedBody: TypingIndicatorRequestPayload | undefined
	let capturedPath: string | undefined
	const fetchImpl: FetchLike = async (
		input: RequestInfo | URL,
		init?: RequestInit,
	) => {
		const url = input.toString()
		if (url.includes('/messages')) {
			capturedPath = url
			capturedBody = JSON.parse(
				init?.body as string,
			) as TypingIndicatorRequestPayload
			return new Response(JSON.stringify({ success: true }), { status: 200 })
		}
		return new Response(JSON.stringify({ ok: true }), { status: 200 })
	}
	const client = createClient({
		accessToken: 'TEST_TOKEN',
		phoneNumberId: '1234567890',
		fetchImpl: fetchImpl as unknown as typeof fetch,
	})
	await client.sendTypingIndicator({
		messageId: 'wamid.ABC123',
		markRead: true,
	})
	expect(capturedPath).toMatch(/v23\.0\/1234567890\/messages$/)
	expect(capturedBody).toMatchObject({
		messaging_product: 'whatsapp',
		message_id: 'wamid.ABC123',
		status: 'read',
		typing_indicator: { type: 'text' },
	})
})
