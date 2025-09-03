/**
 * WhatsApp Cloud API Client (Foundational Implementation)
 * Scope of this initial drop:
 * - Core configuration & auth header injection
 * - Versioned base URL builder (default v23.0)
 * - Basic HTTP request helper with:
 *   - Timeout using AbortController
 *   - Simple exponential backoff + jitter (retry on network errors, 429, 5xx)
 * - Lightweight error hierarchy (will be expanded later)
 * - Public methods: sendText, sendImageByMediaId, sendDocumentByMediaId, uploadMedia (multipart), downloadMedia
 * - Webhook verification utilities will live elsewhere (future files)
 *
 * NOTE: This file temporarily co-locates several types that will be split into:
 *  - errors/
 *  - http/
 *  - modules/messages/
 *  - modules/media/
 *  - types/
 * in subsequent steps. Keeping them here initially allows incremental creation
 * without breaking builds while scaffolding the directory structure.
 */

//////////////////////////
// Constants & Utilities
//////////////////////////

const DEFAULT_GRAPH_VERSION = 'v23.0' as const
const GRAPH_BASE = 'https://graph.facebook.com'

/**
 * Sleep helper (ms)
 */
function delay(ms: number): Promise<void> {
	return new Promise((res) => setTimeout(res, ms))
}

/**
 * Jittered exponential backoff
 */
function computeBackoff(
	attempt: number,
	baseDelayMs: number,
	maxDelayMs: number,
): number {
	const expo = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1))
	// Full jitter
	return Math.floor(Math.random() * expo)
}

//////////////////////////
// Error Types (imported)
// (Moved to ../errors)
//////////////////////////
import {
	BaseWhatsAppError,
	HTTPError,
	RateLimitError,
	TimeoutError,
	ValidationError,
} from '../errors/index.js'
import { MediaModule, MessagesModule } from '../modules/index.js'
import { validateOutboundTextPayload } from '../types/guards.js'

//////////////////////////
// Types
//////////////////////////

export type WhatsAppMessageId = `wamid.${string}`
export type MediaId = string & { readonly __brand: 'MediaId' }
export type PhoneNumberId = string & { readonly __brand: 'PhoneNumberId' }

export interface RetryPolicy {
	maxAttempts: number // inclusive of the first attempt
	baseDelayMs: number
	maxDelayMs: number
	retryOnStatus?: (status: number) => boolean
	retryOnError?: (err: unknown) => boolean
}

export interface RequestHooksContext {
	method: string
	url: string
	attempt: number
	maxAttempts: number
	status?: number
	error?: unknown
}

export interface RequestLifecycleHooks {
	onRequestStart?(ctx: RequestHooksContext): void
	onRequestSuccess?(ctx: RequestHooksContext): void
	onRequestRetry?(ctx: RequestHooksContext & { nextDelayMs: number }): void
	onRequestError?(ctx: RequestHooksContext): void
}

export interface WhatsAppClientConfig {
	accessToken: string
	phoneNumberId: string
	graphVersion?: string
	timeoutMs?: number
	retry?: Partial<RetryPolicy>
	hooks?: Partial<RequestLifecycleHooks>
	fetchImpl?: typeof fetch
}

interface InternalConfig {
	accessToken: string
	phoneNumberId: string
	graphVersion: string
	timeoutMs: number
	retry: RetryPolicy
	hooks: RequestLifecycleHooks
	fetchImpl: typeof fetch
}

export interface SendTextParams {
	to: string
	body: string
	previewUrl?: boolean
}

export interface SendMediaByIdParams {
	to: string
	mediaId: string
	caption?: string
	filename?: string // for documents
	type: 'image' | 'document'
}

export interface UploadMediaParams {
	filename?: string
	contentType: string
	data: ArrayBuffer | Uint8Array | Blob
}

//////////////////////////
// Default Policies
//////////////////////////

const DEFAULT_RETRY_POLICY: RetryPolicy = {
	maxAttempts: 5,
	baseDelayMs: 250,
	maxDelayMs: 4000,
	retryOnStatus: (status) => status === 429 || (status >= 500 && status < 600),
	retryOnError: () => true,
}

const NO_OP_HOOKS: RequestLifecycleHooks = {}

//////////////////////////
// Client
//////////////////////////

export class WhatsAppClient {
	private readonly cfg: InternalConfig

	constructor(config: WhatsAppClientConfig) {
		this.cfg = this.normalizeConfig(config)
		// Compose feature modules
		this.messages = new MessagesModule(this)
		this.media = new MediaModule(this)
	}

	private normalizeConfig(config: WhatsAppClientConfig): InternalConfig {
		if (!config.accessToken) {
			throw new ValidationError('accessToken is required')
		}
		if (!config.phoneNumberId) {
			throw new ValidationError('phoneNumberId is required')
		}
		const graphVersion = config.graphVersion ?? DEFAULT_GRAPH_VERSION
		const timeoutMs = config.timeoutMs ?? 10_000
		const retry: RetryPolicy = {
			...DEFAULT_RETRY_POLICY,
			...config.retry,
			retryOnStatus:
				config.retry?.retryOnStatus ?? DEFAULT_RETRY_POLICY.retryOnStatus,
			retryOnError:
				config.retry?.retryOnError ?? DEFAULT_RETRY_POLICY.retryOnError,
		}
		const hooks: RequestLifecycleHooks = { ...NO_OP_HOOKS, ...config.hooks }
		const fetchImpl = config.fetchImpl ?? fetch
		return {
			accessToken: config.accessToken,
			phoneNumberId: config.phoneNumberId as PhoneNumberId,
			graphVersion,
			timeoutMs,
			retry,
			hooks,
			fetchImpl,
		}
	}

	/**
	 * Build the base URL e.g. https://graph.facebook.com/v23.0
	 */
	private baseUrl(): string {
		return `${GRAPH_BASE}/${this.cfg.graphVersion}`
	}

	/**
	 * Public getters needed by external modules (messages/media)
	 */
	get graphVersion(): string {
		return this.cfg.graphVersion
	}
	get phoneNumberId(): string {
		return this.cfg.phoneNumberId
	}

	/**
	 * Module instances (composition API)
	 */
	public readonly messages!: MessagesModule
	public readonly media!: MediaModule

	/**
	 * Generic JSON POST helper
	 */
	async postJson<TReq extends Record<string, unknown>, TRes = unknown>(
		path: string,
		body: TReq,
	): Promise<TRes> {
		return this.request<TRes>('POST', path, {
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body),
		})
	}

	async request<T = any>(
		method: string,
		path: string,
		options: {
			headers?: Record<string, string>
			body?: BodyInit | null
			signal?: AbortSignal
			expectBinary?: boolean
			omitAuth?: boolean
		} = {},
	): Promise<T> {
		const url = `${this.baseUrl()}${path}`
		const {
			headers = {},
			body,
			signal,
			expectBinary = false,
			omitAuth = false,
		} = options
		const { timeoutMs, accessToken, retry: policy, hooks, fetchImpl } = this.cfg

		let attempt = 0
		let lastErr: unknown

		while (attempt < policy.maxAttempts) {
			attempt += 1
			const controller = new AbortController()
			const timeout = setTimeout(() => controller.abort(), timeoutMs)
			const mergedSignal = signal
			const attemptCtxBase: RequestHooksContext = {
				method,
				url,
				attempt,
				maxAttempts: policy.maxAttempts,
			}
			hooks.onRequestStart?.(attemptCtxBase)
			try {
				const res = await fetchImpl(url, {
					method,
					headers: {
						Accept: 'application/json',
						...(omitAuth
							? {}
							: {
									Authorization: `Bearer ${accessToken}`,
								}),
						...headers,
					},
					body,
					signal: mergedSignal ?? controller.signal,
				})
				clearTimeout(timeout)

				const status = res.status
				let data: unknown
				if (expectBinary) {
					const arrayBuf = await res.arrayBuffer()
					data = new Uint8Array(arrayBuf)
				} else {
					// Try parse JSON, fallback to text
					const txt = await res.text()
					try {
						data = txt.length ? JSON.parse(txt) : {}
					} catch {
						data = txt
					}
				}

				// Rate limit
				if (status === 429) {
					const retryAfterHeader = res.headers.get('Retry-After')
					const retryAfterMs = retryAfterHeader
						? /^\d+$/.test(retryAfterHeader)
							? parseInt(retryAfterHeader, 10) * 1000
							: Date.parse(retryAfterHeader) - Date.now()
						: undefined

					// Optional reset header (epoch seconds or HTTP date)
					const resetHeader =
						res.headers.get('X-RateLimit-Reset') ??
						res.headers.get('x-ratelimit-reset')
					let resetAt: number | undefined
					if (resetHeader) {
						if (/^\d+$/.test(resetHeader)) {
							// Heuristic: if value looks like seconds (10 digits) convert to ms
							const n = parseInt(resetHeader, 10)
							resetAt = n < 1e12 ? n * 1000 : n
						} else {
							const d = Date.parse(resetHeader)
							if (!Number.isNaN(d)) resetAt = d
						}
					}

					const rateErr = new RateLimitError(
						status,
						data,
						retryAfterMs,
						resetAt,
					)
					if (attempt < policy.maxAttempts && policy.retryOnStatus?.(status)) {
						const delayMs =
							retryAfterMs ??
							computeBackoff(attempt, policy.baseDelayMs, policy.maxDelayMs)
						hooks.onRequestRetry?.({
							...attemptCtxBase,
							status,
							error: rateErr,
							nextDelayMs: delayMs,
						})
						await delay(delayMs)
						continue
					}
					hooks.onRequestError?.({ ...attemptCtxBase, status, error: rateErr })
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
							...attemptCtxBase,
							status,
							error: httpErr,
							nextDelayMs: delayMs,
						})
						await delay(delayMs)
						continue
					}
					hooks.onRequestError?.({ ...attemptCtxBase, status, error: httpErr })
					throw httpErr
				}

				hooks.onRequestSuccess?.({ ...attemptCtxBase, status })
				return data as T
			} catch (err) {
				clearTimeout(timeout)
				lastErr = err
				// Timeout
				if (err instanceof DOMException && err.name === 'AbortError') {
					const toErr = new TimeoutError()
					if (attempt < policy.maxAttempts && policy.retryOnError?.(toErr)) {
						const delayMs = computeBackoff(
							attempt,
							policy.baseDelayMs,
							policy.maxDelayMs,
						)
						hooks.onRequestRetry?.({
							...attemptCtxBase,
							error: toErr,
							nextDelayMs: delayMs,
						})
						await delay(delayMs)
						continue
					}
					hooks.onRequestError?.({ ...attemptCtxBase, error: toErr })
					throw toErr
				}
				// Other network / fetch errors
				if (attempt < policy.maxAttempts && policy.retryOnError?.(err)) {
					const delayMs = computeBackoff(
						attempt,
						policy.baseDelayMs,
						policy.maxDelayMs,
					)
					hooks.onRequestRetry?.({
						...attemptCtxBase,
						error: err,
						nextDelayMs: delayMs,
					})
					await delay(delayMs)
					continue
				}
				hooks.onRequestError?.({ ...attemptCtxBase, error: err })
				throw err
			}
		}
		// Exhausted attempts
		throw lastErr ?? new Error('Request failed (unknown)')
	}

	//////////////////////////////
	// Messaging API (subset)
	//////////////////////////////

	/**
	 * Send a text message
	 * POST /{phone-number-id}/messages
	 * Ref: https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages#text-object
	 */
	/**
	 * Backwards compatible wrapper (delegates to messages module)
	 */
	async sendText(params: SendTextParams): Promise<unknown> {
		return this.messages.sendText(params)
	}

	/**
	 * Send an image (by previously uploaded media id)
	 */
	async sendImageByMediaId(
		params: Omit<SendMediaByIdParams, 'type'>,
	): Promise<unknown> {
		return this.messages.sendImageByMediaId(params)
	}

	/**
	 * Send a document (by previously uploaded media id)
	 */
	async sendDocumentByMediaId(
		params: Omit<SendMediaByIdParams, 'type'>,
	): Promise<unknown> {
		return this.messages.sendDocumentByMediaId(params)
	}

	// (sendMediaById logic moved into MessagesModule)

	//////////////////////////////
	// Media
	//////////////////////////////

	/**
	 * Upload media
	 * POST /v{version}/{phone-number-id}/media
	 * The Cloud API expects multipart/form-data with file and type.
	 * For simplicity this method expects raw binary (Uint8Array/ArrayBuffer/Blob) and contentType.
	 */
	async uploadMedia(params: UploadMediaParams): Promise<{ id: MediaId }> {
		return this.media.uploadMedia(params)
	}

	/**
	 * Download media by ID:
	 * Step 1: GET /{media-id}
	 * Step 2: GET URL from response (requires auth)
	 */
	async downloadMedia(mediaId: string): Promise<Uint8Array> {
		return this.media.downloadMedia(mediaId)
	}

	//////////////////////////////
	// Validation helpers
	//////////////////////////////

	private validatePhone(to: string): void {
		// Basic E.164 style check (very light)
		if (!/^\+?\d{6,15}$/.test(to)) {
			throw new ValidationError(`Invalid phone number format: ${to}`)
		}
	}
}

//////////////////////////
// Factory & Exports
//////////////////////////

export interface CreateClientOptions extends WhatsAppClientConfig {}
export function createClient(options: CreateClientOptions): WhatsAppClient {
	return new WhatsAppClient(options)
}

/**
 * Convenience singleton pattern (optional)
 */
let defaultClient: WhatsAppClient | undefined
export function setDefaultClient(client: WhatsAppClient): void {
	defaultClient = client
}
export function getDefaultClient(): WhatsAppClient {
	if (!defaultClient) {
		throw new Error(
			'Default WhatsAppClient not set. Call setDefaultClient() first.',
		)
	}
	return defaultClient
}

// Convenience functional APIs (will be re-exported in barrel index.ts)
export async function sendTextMessage(
	params: SendTextParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.sendText(params)
}
