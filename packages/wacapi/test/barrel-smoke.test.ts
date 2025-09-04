import { expect, test } from 'bun:test'
import {
	createClient,
	downloadMedia,
	sendDocumentMessage,
	sendImageMessage,
	sendLocationRequestMessage,
	setDefaultClient,
	uploadMedia,
} from '../src'

test('barrel functional convenience exports callable', async () => {
	const fetchImpl: typeof fetch = (async (url: string, init?: RequestInit) => {
		if (url.includes('/media') && init?.method === 'POST') {
			return new Response(JSON.stringify({ id: 'MEDIAID' }), { status: 200 })
		}
		if (url.includes('/MEDIAID') && init?.method === 'GET') {
			return new Response(
				JSON.stringify({ url: 'https://graph.facebook.com/v23.0/DL' }),
				{ status: 200 },
			)
		}
		if (url.endsWith('/DL')) {
			return new Response(new Uint8Array([1, 2, 3]), { status: 200 })
		}
		if (url.includes('/messages')) {
			return new Response(JSON.stringify({ ok: true }), { status: 200 })
		}
		return new Response(JSON.stringify({}), { status: 200 })
	}) as unknown as typeof fetch
	const client = createClient({
		accessToken: 'T',
		phoneNumberId: '1234567890',
		fetchImpl,
	})
	setDefaultClient(client)
	const { id } = await uploadMedia({
		data: new Uint8Array([0]),
		contentType: 'image/png',
		filename: 'a.png',
	})
	await sendImageMessage({ to: '+15551230000', mediaId: id })
	await sendDocumentMessage({
		to: '+15551230000',
		mediaId: id,
		filename: 'f.pdf',
	})
	await sendLocationRequestMessage({
		to: '+15551230000',
		bodyText: 'Please share your location for delivery',
	})
	const data = await downloadMedia(id)
	expect(Array.isArray(Array.from(data))).toBe(true)
})
