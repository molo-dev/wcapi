import { expect, test } from 'bun:test'
import { parseWebhookPayload } from '../src'

function wrapMessage(message: Record<string, unknown>) {
	return {
		object: 'whatsapp_business_account',
		entry: [
			{
				changes: [
					{
						value: {
							messages: [message],
						},
					},
				],
			},
		],
	}
}

test('parses location message', () => {
	const payload = wrapMessage({
		id: 'wamid.LOC',
		from: '123',
		type: 'location',
		location: {
			latitude: 1.23,
			longitude: 4.56,
			name: 'Place',
			address: 'Addr',
		},
	})
	const evs = parseWebhookPayload(payload)
	expect(evs[0].type).toBe('message:location')
	if (evs[0].type === 'message:location') {
		expect(evs[0].latitude).toBe(1.23)
		expect(evs[0].longitude).toBe(4.56)
	}
})

test('parses interactive list reply', () => {
	const payload = wrapMessage({
		id: 'wamid.LIST',
		from: '123',
		type: 'interactive',
		interactive: {
			type: 'list_reply',
			list_reply: { id: 'opt1', title: 'Option 1', description: 'Desc' },
		},
	})
	const evs = parseWebhookPayload(payload)
	expect(evs[0].type).toBe('message:interactive:list_reply')
})

test('parses interactive button reply', () => {
	const payload = wrapMessage({
		id: 'wamid.BTN',
		from: '123',
		type: 'interactive',
		interactive: {
			type: 'button_reply',
			button_reply: { id: 'btn1', title: 'Button 1' },
		},
	})
	const evs = parseWebhookPayload(payload)
	expect(evs[0].type).toBe('message:interactive:button_reply')
})

test('parses reaction message', () => {
	const payload = wrapMessage({
		id: 'wamid.REACT',
		from: '123',
		type: 'reaction',
		reaction: { message_id: 'wamid.OTHER', emoji: '👍' },
	})
	const evs = parseWebhookPayload(payload)
	expect(evs[0].type).toBe('message:reaction')
})

test('parses contacts message', () => {
	const payload = wrapMessage({
		id: 'wamid.CONTACT',
		from: '123',
		type: 'contacts',
		contacts: [{ name: { first_name: 'A' } }],
	})
	const evs = parseWebhookPayload(payload)
	expect(evs[0].type).toBe('message:contacts')
})
