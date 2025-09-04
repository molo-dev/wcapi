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

export interface MessageAudioEvent extends BaseWebhookEvent {
	type: 'message:audio'
	messageId: string
	from: string
	mediaId: string
}

export interface MessageVideoEvent extends BaseWebhookEvent {
	type: 'message:video'
	messageId: string
	from: string
	mediaId: string
	caption?: string
}

export interface MessageStickerEvent extends BaseWebhookEvent {
	type: 'message:sticker'
	messageId: string
	from: string
	mediaId: string
	animated?: boolean
}

export interface MessageLocationEvent extends BaseWebhookEvent {
	type: 'message:location'
	messageId: string
	from: string
	latitude: number
	longitude: number
	name?: string
	address?: string
	url?: string
}

export interface MessageInteractiveListReplyEvent extends BaseWebhookEvent {
	type: 'message:interactive:list_reply'
	messageId: string
	from: string
	listReplyId: string
	title: string
	description?: string
}

export interface MessageInteractiveButtonReplyEvent extends BaseWebhookEvent {
	type: 'message:interactive:button_reply'
	messageId: string
	from: string
	buttonId: string
	title: string
}

export interface MessageReactionEvent extends BaseWebhookEvent {
	type: 'message:reaction'
	messageId: string // id of the reaction message itself
	from: string
	reactionToMessageId: string
	emoji: string // may be empty string if user removed reaction (spec nuance)
}

export interface MessageContactsEvent extends BaseWebhookEvent {
	type: 'message:contacts'
	messageId: string
	from: string
	contacts: unknown[] // keep raw; user can refine
}

export interface MessageOrderEvent extends BaseWebhookEvent {
	type: 'message:order'
	messageId: string
	from: string
	catalogId?: string
	productItems?: unknown[]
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
	| MessageAudioEvent
	| MessageVideoEvent
	| MessageStickerEvent
	| MessageLocationEvent
	| MessageInteractiveListReplyEvent
	| MessageInteractiveButtonReplyEvent
	| MessageReactionEvent
	| MessageContactsEvent
	| MessageOrderEvent
	| StatusEvent
	| UnknownEvent

/**
 * Backwards compatibility alias (previous export).
 */
export type WebhookMessageEvent = WebhookEvent

/**
 * Parse inbound webhook JSON (already parsed object) into normalized events.
 */
export function parseWebhookPayload(payload: unknown): WebhookEvent[] {
	if (
		!payload ||
		typeof payload !== 'object' ||
		(payload as { object?: unknown }).object !== 'whatsapp_business_account'
	)
		return []

	interface RawPayloadEntryChangeValue {
		messages?: unknown
		statuses?: unknown
	}
	interface RawPayloadEntryChange {
		value?: RawPayloadEntryChangeValue
	}
	interface RawPayloadEntry {
		changes?: RawPayloadEntryChange[]
	}
	interface RawPayloadShape {
		entry?: RawPayloadEntry[]
	}
	const raw = payload as RawPayloadShape
	const events: WebhookEvent[] = []
	const entries = Array.isArray(raw.entry) ? raw.entry : []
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
						if (m.image?.id) {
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
						if (m.document?.id) {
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
					case 'audio':
						if (m.audio?.id) {
							events.push({
								...base,
								type: 'message:audio',
								messageId: id,
								from,
								mediaId: m.audio.id,
							})
						} else {
							events.push({ ...base, type: 'unknown' })
						}
						break
					case 'video':
						if (m.video?.id) {
							events.push({
								...base,
								type: 'message:video',
								messageId: id,
								from,
								mediaId: m.video.id,
								caption: m.video.caption,
							})
						} else {
							events.push({ ...base, type: 'unknown' })
						}
						break
					case 'sticker':
						if (m.sticker?.id) {
							events.push({
								...base,
								type: 'message:sticker',
								messageId: id,
								from,
								mediaId: m.sticker.id,
								animated: m.sticker.animated,
							})
						} else {
							events.push({ ...base, type: 'unknown' })
						}
						break
					case 'location':
						if (
							m.location &&
							typeof m.location.latitude === 'number' &&
							typeof m.location.longitude === 'number'
						) {
							events.push({
								...base,
								type: 'message:location',
								messageId: id,
								from,
								latitude: m.location.latitude,
								longitude: m.location.longitude,
								name: m.location.name,
								address: m.location.address,
								url: m.location.url,
							})
						} else {
							events.push({ ...base, type: 'unknown' })
						}
						break
					case 'interactive': {
						const interactive = m.interactive
						if (
							interactive &&
							interactive.type === 'list_reply' &&
							interactive.list_reply
						) {
							const lr = interactive.list_reply
							if (typeof lr.id === 'string' && typeof lr.title === 'string') {
								events.push({
									...base,
									type: 'message:interactive:list_reply',
									messageId: id,
									from,
									listReplyId: lr.id,
									title: lr.title,
									description: lr.description,
								})
								break
							}
						} else if (
							interactive &&
							interactive.type === 'button_reply' &&
							interactive.button_reply
						) {
							const br = interactive.button_reply
							if (typeof br.id === 'string' && typeof br.title === 'string') {
								events.push({
									...base,
									type: 'message:interactive:button_reply',
									messageId: id,
									from,
									buttonId: br.id,
									title: br.title,
								})
								break
							}
						}
						// Unknown interactive subtype
						events.push({ ...base, type: 'unknown' })
						break
					}
					case 'reaction':
						if (m.reaction && typeof m.reaction.message_id === 'string') {
							events.push({
								...base,
								type: 'message:reaction',
								messageId: id,
								from,
								reactionToMessageId: m.reaction.message_id,
								emoji:
									typeof m.reaction.emoji === 'string' ? m.reaction.emoji : '',
							})
						} else {
							events.push({ ...base, type: 'unknown' })
						}
						break
					case 'contacts':
						if (Array.isArray(m.contacts)) {
							events.push({
								...base,
								type: 'message:contacts',
								messageId: id,
								from,
								contacts: m.contacts,
							})
						} else {
							events.push({ ...base, type: 'unknown' })
						}
						break
					case 'order':
						if (m.order) {
							events.push({
								...base,
								type: 'message:order',
								messageId: id,
								from,
								catalogId: m.order.catalog_id,
								productItems: m.order.product_items,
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
