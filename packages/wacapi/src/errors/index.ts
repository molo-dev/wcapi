/**
 * Error hierarchy for wacapi
 *
 * These are separated from the client implementation so they can be imported
 * independently without pulling in transport logic.
 */

export abstract class BaseWhatsAppError extends Error {
	code: string
	readonly cause?: unknown
	constructor(message: string, code: string, cause?: unknown) {
		super(message)
		this.code = code
		this.cause = cause
	}
}

export class ValidationError extends BaseWhatsAppError {
	constructor(message: string) {
		super(message, 'VALIDATION')
	}
}

export class TimeoutError extends BaseWhatsAppError {
	constructor(message = 'Request timed out') {
		super(message, 'TIMEOUT')
	}
}

export class HTTPError extends BaseWhatsAppError {
	readonly status: number
	readonly responseBody: unknown
	/** Extracted Graph API error shape if present */
	readonly graph?: {
		message?: string
		type?: string
		code?: number
		error_subcode?: number
		fbtrace_id?: string
	}
	constructor(status: number, body: unknown, message = 'HTTP request failed') {
		let enriched = `${message}: status ${status}`
		let graph: HTTPError['graph'] | undefined
		if (body && typeof body === 'object' && 'error' in body) {
			const raw = (body as { error: unknown }).error
			if (raw && typeof raw === 'object') {
				const r = raw as Record<string, unknown>
				graph = {
					message: typeof r.message === 'string' ? r.message : undefined,
					type: typeof r.type === 'string' ? r.type : undefined,
					code: typeof r.code === 'number' ? r.code : undefined,
					error_subcode:
						typeof r.error_subcode === 'number' ? r.error_subcode : undefined,
					fbtrace_id:
						typeof r.fbtrace_id === 'string' ? r.fbtrace_id : undefined,
				}
				const parts: string[] = []
				if (graph.message) parts.push(graph.message)
				if (graph.type) parts.push(graph.type)
				if (graph.code !== undefined) parts.push(`code ${graph.code}`)
				if (graph.error_subcode !== undefined)
					parts.push(`subcode ${graph.error_subcode}`)
				if (parts.length) enriched += ` - ${parts.join(' | ')}`
			}
		}
		super(enriched, 'HTTP_ERROR')
		this.status = status
		this.responseBody = body
		this.graph = graph
	}
}

export class RateLimitError extends HTTPError {
	readonly retryAfterMs?: number
	readonly resetAt?: number
	constructor(
		status: number,
		body: unknown,
		retryAfterMs?: number,
		resetAt?: number,
	) {
		super(status, body, 'Rate limited')
		this.code = 'RATE_LIMIT'
		this.retryAfterMs = retryAfterMs
		this.resetAt = resetAt
	}
}

export class WebhookSignatureError extends BaseWhatsAppError {
	constructor(message = 'Invalid webhook signature') {
		super(message, 'WEBHOOK_SIGNATURE_INVALID')
	}
}

/**
 * Helper type guard utilities (lightweight)
 */
export function isBaseWhatsAppError(err: unknown): err is BaseWhatsAppError {
	return !!err && typeof err === 'object' && 'code' in err
}

export function isHTTPError(err: unknown): err is HTTPError {
	return isBaseWhatsAppError(err) && err.code === 'HTTP_ERROR'
}

export function isRateLimitError(err: unknown): err is RateLimitError {
	return isBaseWhatsAppError(err) && err.code === 'RATE_LIMIT'
}

export function isValidationError(err: unknown): err is ValidationError {
	return isBaseWhatsAppError(err) && err.code === 'VALIDATION'
}

export function isTimeoutError(err: unknown): err is TimeoutError {
	return isBaseWhatsAppError(err) && err.code === 'TIMEOUT'
}

export function isWebhookSignatureError(
	err: unknown,
): err is WebhookSignatureError {
	return isBaseWhatsAppError(err) && err.code === 'WEBHOOK_SIGNATURE_INVALID'
}
