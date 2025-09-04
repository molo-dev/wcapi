import { expect, test } from 'bun:test'
import {
	createClient,
	MessagesModule,
	sendAudioMessage,
	sendMessage,
	sendStickerMessage,
	sendVideoMessage,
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

test('sendAudio via module', async () => {
	const capture: { body?: any; url?: string } = {}
	const client = mkClient(capture)
	await new MessagesModule(client).sendAudio({
		to: '+15550001',
		mediaId: 'AUDIO123',
	})
	expect(capture.body).toMatchObject({
		type: 'audio',
		audio: { id: 'AUDIO123' },
	})
})

test('sendVideo convenience with caption and context', async () => {
	const capture: { body?: any; url?: string } = {}
	mkClient(capture)
	await sendVideoMessage({
		to: '+15550002',
		mediaId: 'VID123',
		caption: 'Hello',
		replyToMessageId: 'wamid.ORIG',
	})
	expect(capture.body).toMatchObject({
		type: 'video',
		video: { id: 'VID123', caption: 'Hello' },
		context: { message_id: 'wamid.ORIG' },
	})
})

test('sendSticker convenience', async () => {
	const capture: { body?: any; url?: string } = {}
	mkClient(capture)
	await sendStickerMessage({ to: '+15550003', mediaId: 'STICK123' })
	expect(capture.body).toMatchObject({
		type: 'sticker',
		sticker: { id: 'STICK123' },
	})
})

test('generic sendMessage escape hatch with reply context', async () => {
	const capture: { body?: any; url?: string } = {}
	mkClient(capture)
	await sendMessage({
		messaging_product: 'whatsapp',
		to: '+15550004',
		type: 'text',
		text: { body: 'Replying' },
		context: { message_id: 'wamid.REPLYCTX' },
	} as any)
	expect(capture.body).toMatchObject({
		type: 'text',
		context: { message_id: 'wamid.REPLYCTX' },
	})
})
