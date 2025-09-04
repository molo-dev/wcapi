import { expect, test } from 'bun:test'
import { parseWebhookPayload } from '../src/index.js'

function wrap(messages: any[]) {
	return {
		object: 'whatsapp_business_account',
		entry: [{ changes: [{ value: { messages } }] }],
	}
}

test('parse audio message', () => {
	const events = parseWebhookPayload(
		wrap([{ id: 'wamid.1', from: '111', type: 'audio', audio: { id: 'A1' } }]),
	)
	expect(events[0].type).toBe('message:audio')
	expect((events[0] as any).mediaId).toBe('A1')
})

test('parse video message', () => {
	const events = parseWebhookPayload(
		wrap([
			{
				id: 'wamid.2',
				from: '222',
				type: 'video',
				video: { id: 'V1', caption: 'Cap' },
			},
		]),
	)
	expect(events[0].type).toBe('message:video')
	expect((events[0] as any).caption).toBe('Cap')
})

test('parse sticker message', () => {
	const events = parseWebhookPayload(
		wrap([
			{
				id: 'wamid.3',
				from: '333',
				type: 'sticker',
				sticker: { id: 'S1', animated: true },
			},
		]),
	)
	expect(events[0].type).toBe('message:sticker')
	expect((events[0] as any).animated).toBe(true)
})

test('parse order message', () => {
	const events = parseWebhookPayload(
		wrap([
			{
				id: 'wamid.4',
				from: '444',
				type: 'order',
				order: {
					catalog_id: 'CAT',
					product_items: [{ product_retailer_id: 'SKU1' }],
				},
			},
		]),
	)
	expect(events[0].type).toBe('message:order')
	expect((events[0] as any).catalogId).toBe('CAT')
})
