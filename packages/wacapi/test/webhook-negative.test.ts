import { expect, test } from 'bun:test'
import {
	assertValidWebhookSignature,
	computeWebhookSignature,
	parseWebhookPayload,
	WebhookSignatureError,
} from '../src'

test('assertValidWebhookSignature throws on bad signature', async () => {
	const secret = 'shhh'
	const body = JSON.stringify({ a: 1 })
	const good = await computeWebhookSignature(secret, body)
	expect(good.startsWith('sha256=')).toBe(true)
	await expect(
		assertValidWebhookSignature(secret, body, 'sha256=badsig'),
	).rejects.toBeInstanceOf(WebhookSignatureError)
})

test('parseWebhookPayload returns [] for non-matching object', () => {
	const events = parseWebhookPayload({ object: 'other' })
	expect(events).toEqual([])
})

test('parseWebhookPayload unknown fallback when empty structure', () => {
	const events = parseWebhookPayload({
		object: 'whatsapp_business_account',
		entry: [],
	})
	expect(events.length).toBe(1)
	expect(events[0].type).toBe('unknown')
})
