import { expect, test } from 'bun:test'
import { createClient, HTTPError } from '../src'

test('uploadMedia sends multipart form and returns id', async () => {
	let bodyCapture: BodyInit | undefined
	const fetchImpl: typeof fetch = (async (url: string, init?: RequestInit) => {
		if (url.includes('/media')) {
			bodyCapture = init?.body
			return new Response(JSON.stringify({ id: 'MEDIA123' }), { status: 200 })
		}
		throw new Error(`unexpected url ${url}`)
	}) as unknown as typeof fetch
	const client = createClient({
		accessToken: 'T',
		phoneNumberId: '1234567890',
		fetchImpl,
	})
	const bin = new Uint8Array([1, 2, 3])
	const res = await client.uploadMedia({
		data: bin,
		contentType: 'image/png',
		filename: 'a.png',
	})
	expect(res.id).toBe('MEDIA123')
	expect(bodyCapture).toBeTruthy()
})

test('downloadMedia happy path (meta then binary)', async () => {
	let step = 0
	const fetchImpl: typeof fetch = (async (url: string) => {
		step++
		if (step === 1) {
			// metadata call
			expect(/\/v23\.0\/MEDIAID$/.test(url)).toBe(true)
			return new Response(
				JSON.stringify({ url: 'https://graph.facebook.com/v23.0/REALURL' }),
				{ status: 200 },
			)
		}
		if (step === 2) {
			// actual download
			expect(url.endsWith('/REALURL')).toBe(true)
			return new Response(new Uint8Array([9, 8, 7]), { status: 200 })
		}
		throw new Error('too many calls')
	}) as unknown as typeof fetch
	const client = createClient({
		accessToken: 'T',
		phoneNumberId: '1234567890',
		fetchImpl,
	})
	const data = await client.downloadMedia('MEDIAID')
	expect(Array.from(data)).toEqual([9, 8, 7])
})

test('downloadMedia missing url triggers HTTPError', async () => {
	const fetchImpl: typeof fetch = (async (_url: string) =>
		new Response(JSON.stringify({ not: 'there' }), {
			status: 200,
		})) as unknown as typeof fetch
	const client = createClient({
		accessToken: 'T',
		phoneNumberId: '1234567890',
		fetchImpl,
	})
	await expect(client.downloadMedia('MEDIAID')).rejects.toBeInstanceOf(
		HTTPError,
	)
})
