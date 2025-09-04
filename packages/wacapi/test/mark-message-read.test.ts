import { expect, test } from 'bun:test'
import {
	createClient,
	markMessageRead,
	setDefaultClient,
} from '../src/index.js'

function mk(capture: { body?: any }) {
	const client = createClient({
		accessToken: 'TEST',
		phoneNumberId: '1234567890',
		fetchImpl: (async (_i: RequestInfo | URL, init?: RequestInit) => {
			if (init?.body) capture.body = JSON.parse(init.body as string)
			return new Response(JSON.stringify({ ok: true }), { status: 200 })
		}) as unknown as typeof fetch,
	})
	setDefaultClient(client)
	return client
}

test('markMessageRead sends status read payload', async () => {
	const cap: { body?: any } = {}
	mk(cap)
	await markMessageRead('wamid.ORIGINAL')
	expect(cap.body).toMatchObject({
		status: 'read',
		message_id: 'wamid.ORIGINAL',
	})
})

test('markMessageRead rejects empty id', async () => {
	const cap: { body?: any } = {}
	mk(cap)
	await expect(markMessageRead('')).rejects.toThrow(
		/messageId must be a non-empty string/,
	)
})
