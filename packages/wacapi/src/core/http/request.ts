import { HTTPError, RateLimitError, TimeoutError } from '../../errors/index.js'
import type { RequestLifecycleHooks, RetryPolicy } from '../types-internal'
import { computeBackoff, delay } from './backoff.js'

export interface ExecuteRequestOptions {
	method: string
	url: string
	headers?: Record<string, string>
	body?: BodyInit | null
	signal?: AbortSignal
	expectBinary?: boolean
	omitAuth?: boolean
	accessToken: string
	timeoutMs: number
	retry: RetryPolicy
	hooks: RequestLifecycleHooks
	fetchImpl: typeof fetch
}

export async function executeRequest<T = unknown>(
	opts: ExecuteRequestOptions,
): Promise<T> {
	const {
		method,
		url,
		headers = {},
		body,
		signal,
		expectBinary = false,
		omitAuth = false,
		accessToken,
		timeoutMs,
		retry: policy,
		hooks,
		fetchImpl,
	} = opts

	let attempt = 0
	let lastErr: unknown
	while (attempt < policy.maxAttempts) {
		attempt += 1
		const controller = new AbortController()
		const timeout = setTimeout(() => controller.abort(), timeoutMs)
		const ctxBase = {
			method,
			url,
			attempt,
			maxAttempts: policy.maxAttempts,
		}
		hooks.onRequestStart?.(ctxBase)
		try {
			const res = await fetchImpl(url, {
				method,
				headers: {
					Accept: 'application/json',
					...(omitAuth ? {} : { Authorization: `Bearer ${accessToken}` }),
					...headers,
				},
				body,
				signal: signal ?? controller.signal,
			})
			clearTimeout(timeout)
			const status = res.status
			let data: unknown
			if (expectBinary) {
				data = new Uint8Array(await res.arrayBuffer())
			} else {
				const txt = await res.text()
				try {
					data = txt.length ? JSON.parse(txt) : {}
				} catch {
					data = txt
				}
			}

			if (status === 429) {
				const retryAfterHeader = res.headers.get('Retry-After')
				const retryAfterMs = retryAfterHeader
					? /^\d+$/.test(retryAfterHeader)
						? parseInt(retryAfterHeader, 10) * 1000
						: Date.parse(retryAfterHeader) - Date.now()
					: undefined
				const resetHeader =
					res.headers.get('X-RateLimit-Reset') ??
					res.headers.get('x-ratelimit-reset')
				let resetAt: number | undefined
				if (resetHeader) {
					if (/^\d+$/.test(resetHeader)) {
						const n = parseInt(resetHeader, 10)
						resetAt = n < 1e12 ? n * 1000 : n
					} else {
						const d = Date.parse(resetHeader)
						if (!Number.isNaN(d)) resetAt = d
					}
				}
				const rateErr = new RateLimitError(status, data, retryAfterMs, resetAt)
				if (attempt < policy.maxAttempts && policy.retryOnStatus?.(status)) {
					const delayMs =
						retryAfterMs ??
						computeBackoff(attempt, policy.baseDelayMs, policy.maxDelayMs)
					hooks.onRequestRetry?.({
						...ctxBase,
						status,
						error: rateErr,
						nextDelayMs: delayMs,
					})
					await delay(delayMs)
					continue
				}
				hooks.onRequestError?.({ ...ctxBase, status, error: rateErr })
				throw rateErr
			}

			if (status < 200 || status >= 300) {
				const httpErr = new HTTPError(status, data)
				if (attempt < policy.maxAttempts && policy.retryOnStatus?.(status)) {
					const delayMs = computeBackoff(
						attempt,
						policy.baseDelayMs,
						policy.maxDelayMs,
					)
					hooks.onRequestRetry?.({
						...ctxBase,
						status,
						error: httpErr,
						nextDelayMs: delayMs,
					})
					await delay(delayMs)
					continue
				}
				hooks.onRequestError?.({ ...ctxBase, status, error: httpErr })
				throw httpErr
			}
			hooks.onRequestSuccess?.({ ...ctxBase, status })
			return data as T
		} catch (err) {
			clearTimeout(timeout)
			lastErr = err
			if (err instanceof DOMException && err.name === 'AbortError') {
				const toErr = new TimeoutError()
				if (attempt < policy.maxAttempts && policy.retryOnError?.(toErr)) {
					const delayMs = computeBackoff(
						attempt,
						policy.baseDelayMs,
						policy.maxDelayMs,
					)
					hooks.onRequestRetry?.({
						...ctxBase,
						error: toErr,
						nextDelayMs: delayMs,
					})
					await delay(delayMs)
					continue
				}
				hooks.onRequestError?.({ ...ctxBase, error: toErr })
				throw toErr
			}
			if (attempt < policy.maxAttempts && policy.retryOnError?.(err)) {
				const delayMs = computeBackoff(
					attempt,
					policy.baseDelayMs,
					policy.maxDelayMs,
				)
				hooks.onRequestRetry?.({ ...ctxBase, error: err, nextDelayMs: delayMs })
				await delay(delayMs)
				continue
			}
			hooks.onRequestError?.({ ...ctxBase, error: err })
			throw err
		}
	}
	throw lastErr ?? new Error('Request failed (unknown)')
}
