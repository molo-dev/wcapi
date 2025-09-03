import { expect, test } from 'bun:test'
import { createClient, TimeoutError } from '../src'

// Network error retry then success

test('network error retry then success', async () => {
	let attempt = 0
	const delays: number[] = []
	const fetchImpl: typeof fetch = (async () => {
		attempt++
		if (attempt === 1) {
			throw new TypeError('network')
		}
		return new Response(JSON.stringify({ ok: true }), { status: 200 })
	}) as unknown as typeof fetch
	const client = createClient({
		accessToken: 'TEST',
		phoneNumberId: '1234567890',
		fetchImpl,
		retry: { maxAttempts: 3, baseDelayMs: 10, maxDelayMs: 50 },
		hooks: {
			onRequestRetry: (c) => {
				delays.push(c.nextDelayMs)
			},
		},
	})
	const res = await client.sendText({ to: '+15551230000', body: 'hi' })
	expect(res).toBeTruthy()
	expect(attempt).toBe(2)
	expect(delays.length).toBe(1)
	expect(delays[0]).toBeGreaterThanOrEqual(0)
	expect(delays[0]).toBeLessThanOrEqual(10) // attempt 1 expo cap = baseDelayMs
})

// Abort via external signal

test('AbortError from fetch maps to TimeoutError', async () => {
	const fetchImpl: typeof fetch = (async () => {
		return new Promise<Response>((_resolve, reject) => {
			setTimeout(() => reject(new DOMException('Aborted', 'AbortError')), 0)
		})
	}) as unknown as typeof fetch
	const client = createClient({
		accessToken: 'TEST',
		phoneNumberId: '1234567890',
		fetchImpl,
		retry: { maxAttempts: 1 },
	})
	await expect(
		client.sendText({ to: '+15551230001', body: 'hi' }),
	).rejects.toBeInstanceOf(TimeoutError)
})

// Jitter bounds across multiple retries (5xx)

test('jitter backoff does not exceed computed expo cap', async () => {
	let attempt = 0
	const observed: number[] = []
	const fetchImpl: typeof fetch = (async () => {
		attempt++
		if (attempt < 4) {
			return new Response(JSON.stringify({}), { status: 500 })
		}
		return new Response(JSON.stringify({ ok: true }), { status: 200 })
	}) as unknown as typeof fetch
	const baseDelayMs = 20
	const client = createClient({
		accessToken: 'TEST',
		phoneNumberId: '1234567890',
		fetchImpl,
		retry: { maxAttempts: 5, baseDelayMs, maxDelayMs: 200 },
		hooks: {
			onRequestRetry: (c) => observed.push(c.nextDelayMs),
		},
	})
	const res = await client.sendText({ to: '+15551230002', body: 'yo' })
	expect(res).toBeTruthy()
	// 3 retries before success
	expect(observed.length).toBe(3)
	observed.forEach((d, i) => {
		const attemptNum = i + 1 // attempt numbers for which retry scheduled
		const expoCap = Math.min(200, baseDelayMs * 2 ** (attemptNum - 1))
		expect(d).toBeGreaterThanOrEqual(0)
		expect(d).toBeLessThanOrEqual(expoCap)
	})
})
