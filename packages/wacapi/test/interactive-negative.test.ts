import { expect, test } from 'bun:test'
import { createClient, MessagesModule } from '../src/index.js'

function mkClient() {
	return createClient({
		accessToken: 'TEST',
		phoneNumberId: '1234567890',
		fetchImpl: (async (_url: string, _init?: RequestInit) =>
			new Response(JSON.stringify({ ok: true }), {
				status: 200,
			})) as unknown as typeof fetch,
	})
}

test('interactive list requires at least one section', async () => {
	const client = mkClient()
	const messages = new MessagesModule(client)
	await expect(
		messages.sendInteractiveList({
			to: '+15551234567',
			bodyText: 'Pick',
			buttonText: 'Go',
			sections: [],
		}),
	).rejects.toHaveProperty('code', 'VALIDATION')
})

test('interactive buttons require at least one button', async () => {
	const client = mkClient()
	const messages = new MessagesModule(client)
	await expect(
		messages.sendInteractiveButtons({
			to: '+15551234567',
			bodyText: 'Confirm?',
			buttons: [],
		}),
	).rejects.toHaveProperty('code', 'VALIDATION')
})

test('interactive buttons rejects > 3 buttons', async () => {
	const client = mkClient()
	const messages = new MessagesModule(client)
	await expect(
		messages.sendInteractiveButtons({
			to: '+15551234567',
			bodyText: 'Too many',
			buttons: [
				{ id: '1', title: 'One' },
				{ id: '2', title: 'Two' },
				{ id: '3', title: 'Three' },
				{ id: '4', title: 'Four' },
			],
		}),
	).rejects.toHaveProperty('code', 'VALIDATION')
})

test('location request requires bodyText', async () => {
	const client = mkClient()
	const messages = new MessagesModule(client)
	await expect(
		messages.sendLocationRequest({
			to: '+15551234567',
			bodyText: '',
		}),
	).rejects.toHaveProperty('code', 'VALIDATION')
})

test('location request requires valid recipient', async () => {
	const client = mkClient()
	const messages = new MessagesModule(client)
	await expect(
		messages.sendLocationRequest({
			to: '',
			bodyText: 'Please share your location',
		}),
	).rejects.toHaveProperty('code', 'VALIDATION')
})
