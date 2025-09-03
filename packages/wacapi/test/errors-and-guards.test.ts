import { expect, test } from 'bun:test'
import {
	createClient,
	diagnoseWhatsAppPathError,
	HTTPError,
	isHTTPError,
	isRateLimitError,
	isTimeoutError,
	isValidationError,
	type RateLimitError,
	TimeoutError,
	ValidationError,
} from '../src'

// Helper to make a minimal client with custom fetch
type FetchLike = (
	input: RequestInfo | URL,
	init?: RequestInit,
) => Promise<Response>

function makeClient(
	fetchImpl: FetchLike,
	extra: Partial<Parameters<typeof createClient>[0]> = {},
) {
	return createClient({
		accessToken: 'TEST',
		phoneNumberId: '1234567890',
		fetchImpl: fetchImpl as unknown as typeof fetch,
		retry: { maxAttempts: 1 },
		...extra,
	})
}

test('HTTPError thrown for non-retryable 400', async () => {
	const fetchImpl: FetchLike = async () =>
		new Response(JSON.stringify({ error: 'bad' }), { status: 400 })
	const client = makeClient(fetchImpl)
	await expect(client.request('GET', '/v23.0/anything')).rejects.toBeInstanceOf(
		HTTPError,
	)
})

test('RateLimitError parses numeric Retry-After seconds', async () => {
	const fetchImpl: FetchLike = async () =>
		new Response(JSON.stringify({}), {
			status: 429,
			headers: { 'Retry-After': '2' },
		})
	const client = makeClient(fetchImpl)
	try {
		await client.request('GET', '/v23.0/anything')
	} catch (e) {
		expect(isRateLimitError(e)).toBe(true)
		const r = e as RateLimitError
		expect(r.retryAfterMs).toBe(2000)
	}
})

test('RateLimitError parses HTTP date Retry-After', async () => {
	const targetDate = new Date(Date.now() + 5000)
	const httpDate = targetDate.toUTCString()
	const fetchImpl: FetchLike = async () =>
		new Response(JSON.stringify({}), {
			status: 429,
			headers: { 'Retry-After': httpDate },
		})
	const client = makeClient(fetchImpl)
	try {
		await client.request('GET', '/v23.0/anything')
	} catch (e) {
		expect(isRateLimitError(e)).toBe(true)
		const r = e as RateLimitError
		expect(r.retryAfterMs).toBeLessThanOrEqual(5000)
		expect(r.retryAfterMs).toBeGreaterThan(0)
	}
})

test('X-RateLimit-Reset epoch seconds converted to ms', async () => {
	const resetSec = Math.floor(Date.now() / 1000) + 60
	const fetchImpl: FetchLike = async () =>
		new Response(JSON.stringify({}), {
			status: 429,
			headers: { 'X-RateLimit-Reset': String(resetSec) },
		})
	const client = makeClient(fetchImpl)
	try {
		await client.request('GET', '/v23.0/anything')
	} catch (e) {
		expect(isRateLimitError(e)).toBe(true)
		const r = e as RateLimitError
		expect(r.resetAt && r.resetAt > Date.now()).toBe(true)
	}
})

test('type guard utilities recognize errors', () => {
	const v = new ValidationError('nope')
	expect(isValidationError(v)).toBe(true)
	const t = new TimeoutError()
	expect(isTimeoutError(t)).toBe(true)
	const h = new HTTPError(500, {})
	expect(isHTTPError(h)).toBe(true)
})

test('diagnoseWhatsAppPathError returns guidance for Graph 2500 path error', () => {
	const body = {
		error: {
			message: 'Unknown path components: /721054627766253/messages',
			type: 'OAuthException',
			code: 2500,
		},
	}
	const err = new HTTPError(400, body)
	const guidance = diagnoseWhatsAppPathError(err, '721054627766253')
	expect(guidance).toBeTruthy()
	expect(guidance).toContain('Graph error 2500')
	expect(guidance).toContain('721054627766253')
})
