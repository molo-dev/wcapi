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
// Constants
//////////////////////////

const DEFAULT_GRAPH_VERSION = 'v23.0' as const
const GRAPH_BASE = 'https://graph.facebook.com'

//////////////////////////
// Error Types (imported)
// (Moved to ../errors)
//////////////////////////
import { ValidationError } from '../errors/index.js'
import { MediaModule, MessagesModule } from '../modules/index.js'
import { executeRequest } from './http/request.js'
import type { RequestLifecycleHooks, RetryPolicy } from './types-internal.js'

// Re-export types (including RequestHooksContext) for public API surface
export type {
	RequestHooksContext,
	RequestLifecycleHooks,
	RetryPolicy,
} from './types-internal.js'
//////////////////////////
// Types
//////////////////////////

export type WhatsAppMessageId = `wamid.${string}`
export type MediaId = string & { readonly __brand: 'MediaId' }
export type PhoneNumberId = string & { readonly __brand: 'PhoneNumberId' }

// (RetryPolicy, RequestLifecycleHooks imported from types-internal)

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
	/** Optional: reply to an existing inbound message (adds context.message_id) */
	replyToMessageId?: string
}

export interface SendMediaByIdParams {
	to: string
	mediaId: string
	/** Optional: send by direct URL instead of previously uploaded media id. Exactly one of mediaId or mediaLink must be provided. */
	mediaLink?: string
	caption?: string
	filename?: string // for documents
	type: 'image' | 'document'
	/** Optional: reply to an existing inbound message */
	replyToMessageId?: string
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

	async request<T = unknown>(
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
		const { timeoutMs, accessToken, retry, hooks, fetchImpl } = this.cfg
		return executeRequest<T>({
			method,
			url,
			headers,
			body,
			signal,
			expectBinary,
			omitAuth,
			accessToken,
			timeoutMs,
			retry,
			hooks,
			fetchImpl,
		})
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

	/**
	 * Send a typing indicator referencing an inbound message. Optionally marks message read.
	 */
	async sendTypingIndicator(
		params: import('../modules/index.js').SendTypingIndicatorParams,
	): Promise<unknown> {
		return this.messages.sendTypingIndicator(params)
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
