/**
 * Webhook verification, signature utilities & basic event normalization.
 *
 * Provides:
 *  - verifyWebhookChallenge
 *  - compute/verify/assert signature helpers
 *  - parseWebhookPayload -> normalized discriminated events
 *
 * Event Parsing:
 *  The WhatsApp Cloud API webhook shape (simplified):
 *  {
 *    "object": "whatsapp_business_account",
 *    "entry": [{
 *      "changes": [{
 *        "value": {
 *          "messages": [{ id, from, type, text?, image?, document?, ... }],
 *          "statuses": [{ id, status, timestamp, ... }]
 *        }
 *      }]
 *    }]
 *  }
 *
 * This module flattens messages & statuses into a uniform WebhookEvent union.
 */
import { WebhookSignatureError } from '../errors/index.js'

/**
 * Handle the initial Meta (Facebook) webhook verification challenge.
 * Meta sends a GET request with:
 *  - hub.mode
 *  - hub.challenge
 *  - hub.verify_token
 *
 * You must echo hub.challenge if the verify token matches your expected token.
 */
export function verifyWebhookChallenge(
	query: Record<string, string | string[] | undefined>,
	expectedVerifyToken: string,
): { valid: boolean; status: number; body: string } {
	const mode = first(query['hub.mode'])
	const challenge = first(query['hub.challenge']) ?? ''
	const token = first(query['hub.verify_token'])
	if (mode === 'subscribe' && token === expectedVerifyToken) {
		return { valid: true, status: 200, body: challenge }
	}
	return { valid: false, status: 403, body: 'Forbidden' }
}

function first(v: string | string[] | undefined): string | undefined {
	return Array.isArray(v) ? v[0] : v
}

/**
 * Async HMAC SHA256 signature (X-Hub-Signature-256) of raw body bytes.
 */
export async function computeWebhookSignature(
	appSecret: string,
	rawBody: Uint8Array | string,
): Promise<string> {
	const enc =
		typeof rawBody === 'string' ? new TextEncoder().encode(rawBody) : rawBody
	// Always copy into a fresh ArrayBuffer to avoid SharedArrayBuffer / ArrayBufferLike typing issues in Bun
	const copy = new Uint8Array(enc.byteLength)
	copy.set(enc)
	const dataBuffer = copy.buffer
	const cryptoKey = await crypto.subtle.importKey(
		'raw',
		new TextEncoder().encode(appSecret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign'],
	)
	const sigBuf = await crypto.subtle.sign('HMAC', cryptoKey, dataBuffer)
	const hex = bufferToHex(new Uint8Array(sigBuf))
	return `sha256=${hex}`
}

function bufferToHex(buf: Uint8Array): string {
	return [...buf].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Verify the X-Hub-Signature-256 header.
 * Returns true/false (does not throw).
 */
export async function verifyWebhookSignature(
	appSecret: string,
	rawBody: Uint8Array | string,
	signatureHeader: string | null | undefined,
): Promise<boolean> {
	if (!signatureHeader || !signatureHeader.startsWith('sha256=')) return false
	const expected = await computeWebhookSignature(appSecret, rawBody)
	return constantTimeEqual(expected, signatureHeader)
}

/**
 * Throws WebhookSignatureError if invalid.
 */
export async function assertValidWebhookSignature(
	appSecret: string,
	rawBody: Uint8Array | string,
	signatureHeader: string | null | undefined,
): Promise<void> {
	const ok = await verifyWebhookSignature(appSecret, rawBody, signatureHeader)
	if (!ok) throw new WebhookSignatureError()
}

/**
 * Constant-time comparison to avoid timing attacks.
 */
function constantTimeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false
	let result = 0
	for (let i = 0; i < a.length; i++) {
		result |= a.charCodeAt(i) ^ b.charCodeAt(i)
	}
	return result === 0
}

/**
 * Discriminated webhook event model
 */

export interface BaseWebhookEvent {
	object: 'whatsapp_business_account'
	type: string
	raw: unknown
}

export interface MessageTextEvent extends BaseWebhookEvent {
	type: 'message:text'
	messageId: string
	from: string
	body: string
}

export interface MessageImageEvent extends BaseWebhookEvent {
	type: 'message:image'
	messageId: string
	from: string
	mediaId: string
	caption?: string
}

export interface MessageDocumentEvent extends BaseWebhookEvent {
	type: 'message:document'
	messageId: string
	from: string
	mediaId: string
	filename?: string
	caption?: string
}

export interface StatusEvent extends BaseWebhookEvent {
	type: 'status'
	messageId: string
	status: string
	timestamp?: string
	recipientId?: string
}

export interface UnknownEvent extends BaseWebhookEvent {
	type: 'unknown'
}

export type WebhookEvent =
	| MessageTextEvent
	| MessageImageEvent
	| MessageDocumentEvent
	| StatusEvent
	| UnknownEvent

/**
 * Backwards compatibility alias (previous export).
 */
export type WebhookMessageEvent = WebhookEvent

/**
 * Parse inbound webhook JSON (already parsed object) into normalized events.
 */
export function parseWebhookPayload(payload: any): WebhookEvent[] {
	if (!payload || payload.object !== 'whatsapp_business_account') return []

	const events: WebhookEvent[] = []
	const entries = Array.isArray(payload.entry) ? payload.entry : []
	for (const entry of entries) {
		const changes = Array.isArray(entry?.changes) ? entry.changes : []
		for (const change of changes) {
			const value = change?.value
			if (!value) continue

			// Messages
			const messages = Array.isArray(value.messages) ? value.messages : []
			for (const m of messages) {
				if (!m || typeof m !== 'object') continue
				const base = {
					object: 'whatsapp_business_account' as const,
					raw: m,
				}
				const id = m.id ?? m.message_id
				const from = m.from
				switch (m.type) {
					case 'text':
						if (m.text && typeof m.text.body === 'string') {
							events.push({
								...base,
								type: 'message:text',
								messageId: id,
								from,
								body: m.text.body,
							})
						} else {
							events.push({
								...base,
								type: 'unknown',
							})
						}
						break
					case 'image':
						if (m.image && m.image.id) {
							events.push({
								...base,
								type: 'message:image',
								messageId: id,
								from,
								mediaId: m.image.id,
								caption: m.image.caption,
							})
						} else {
							events.push({ ...base, type: 'unknown' })
						}
						break
					case 'document':
						if (m.document && m.document.id) {
							events.push({
								...base,
								type: 'message:document',
								messageId: id,
								from,
								mediaId: m.document.id,
								filename: m.document.filename,
								caption: m.document.caption,
							})
						} else {
							events.push({ ...base, type: 'unknown' })
						}
						break
					default:
						events.push({ ...base, type: 'unknown' })
				}
			}

			// Statuses
			const statuses = Array.isArray(value.statuses) ? value.statuses : []
			for (const s of statuses) {
				if (!s || typeof s !== 'object') continue
				events.push({
					object: 'whatsapp_business_account',
					type: 'status',
					raw: s,
					messageId: s.id,
					status: s.status,
					timestamp: s.timestamp,
					recipientId: s.recipient_id,
				})
			}
		}
	}

	if (!events.length) {
		// Fallback unknown wrapper
		return [
			{ object: 'whatsapp_business_account', type: 'unknown', raw: payload },
		]
	}
	return events
}
