import { expect, test } from 'bun:test'
import { createWebhookEventDispatcher, parseWebhookPayload } from '../src'

const samplePayload = {
	object: 'whatsapp_business_account',
	entry: [
		{
			changes: [
				{
					value: {
						messages: [
							{
								id: 'wamid.1',
								from: '1555',
								type: 'text',
								text: { body: 'Hi' },
							},
						],
					},
				},
			],
		},
	],
}

test('dispatcher delivers specific and wildcard handlers', async () => {
	const dispatcher = createWebhookEventDispatcher()
	const events = parseWebhookPayload(samplePayload)
	const delivered: string[] = []
	dispatcher.on('message:text', (e) => {
		delivered.push('specific:' + e.type)
	})
	dispatcher.on('*', (e) => {
		delivered.push('wild:' + e.type)
	})
	for (const ev of events) await dispatcher.emit(ev)
	expect(delivered).toEqual(['specific:message:text', 'wild:message:text'])
})

test('once handler only fires once', async () => {
	const dispatcher = createWebhookEventDispatcher()
	let count = 0
	dispatcher.once('message:text', () => {
		count++
	})
	const events = parseWebhookPayload(samplePayload)
	await dispatcher.emit(events[0])
	await dispatcher.emit(events[0])
	expect(count).toBe(1)
})

test('off removes handler', async () => {
	const dispatcher = createWebhookEventDispatcher()
	let count = 0
	const h = () => {
		count++
	}
	dispatcher.on('message:text', h)
	const events = parseWebhookPayload(samplePayload)
	await dispatcher.emit(events[0])
	dispatcher.off('message:text', h)
	await dispatcher.emit(events[0])
	expect(count).toBe(1)
})

test('clear removes all handlers', async () => {
	const dispatcher = createWebhookEventDispatcher()
	let count = 0
	dispatcher.on('message:text', () => {
		count++
	})
	const events = parseWebhookPayload(samplePayload)
	dispatcher.clear('message:text')
	await dispatcher.emit(events[0])
	expect(count).toBe(0)
})
