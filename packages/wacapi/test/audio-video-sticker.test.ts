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

test('sendAudio via module (id)', async () => {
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

test('sendAudio via module (link)', async () => {
	const capture: { body?: any; url?: string } = {}
	const client = mkClient(capture)
	await new MessagesModule(client).sendAudio({
		to: '+15550001',
		mediaLink: 'https://example.com/audio.mp3',
	})
	expect(capture.body).toMatchObject({
		type: 'audio',
		audio: { link: 'https://example.com/audio.mp3' },
	})
})

test('sendVideo convenience with caption and context (id)', async () => {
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

test('sendVideo convenience with caption (link)', async () => {
	const capture: { body?: any; url?: string } = {}
	mkClient(capture)
	await sendVideoMessage({
		to: '+15550002',
		mediaLink: 'https://cdn.example.com/v.mp4',
		caption: 'Hello',
	})
	expect(capture.body).toMatchObject({
		type: 'video',
		video: { link: 'https://cdn.example.com/v.mp4', caption: 'Hello' },
	})
})

test('sendSticker convenience (id)', async () => {
	const capture: { body?: any; url?: string } = {}
	mkClient(capture)
	await sendStickerMessage({ to: '+15550003', mediaId: 'STICK123' })
	expect(capture.body).toMatchObject({
		type: 'sticker',
		sticker: { id: 'STICK123' },
	})
})

test('sendSticker convenience (link)', async () => {
	const capture: { body?: any; url?: string } = {}
	mkClient(capture)
	await sendStickerMessage({
		to: '+15550003',
		mediaLink: 'https://ex.com/s.webp',
	} as any)
	expect(capture.body).toMatchObject({
		type: 'sticker',
		sticker: { link: 'https://ex.com/s.webp' },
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
