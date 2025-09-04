/**
 * Lightweight runtime guard & assertion utilities.
 *
 * These provide minimal (non-heavyweight) runtime validation to complement the
 * compile-time TypeScript types. They intentionally avoid pulling in any
 * external schema/validation libraries to keep the core lightweight.
 *
 * NOTE: These guards are not exhaustive; they are intended to catch obvious
 * misuse early and provide clearer error messages for consumers.
 */

import type { SendTextParams } from '../core/client.js'
import { ValidationError } from '../errors/index.js'
import type { WebhookEvent } from '../webhook/verify.js'

/**
 * Basic E.164-ish phone pattern (very permissive: optional + and 6-15 digits).
 * Matches what the client internally already relied upon.
 */
export const PHONE_REGEX: RegExp = /^\+?\d{6,15}$/

/**
 * Type guard for a phone number string.
 */
export function isPhoneNumber(value: unknown): value is string {
	return typeof value === 'string' && PHONE_REGEX.test(value)
}

/**
 * Assertion version of isPhoneNumber.
 */
export function assertPhoneNumber(
	value: unknown,
	fieldName = 'phone',
): asserts value is string {
	if (!isPhoneNumber(value)) {
		throw new ValidationError(
			`Invalid phone number format for ${fieldName}: ${String(value)}`,
		)
	}
}

/**
 * Guard for SendTextParams shape.
 */
export function isSendTextParams(v: unknown): v is SendTextParams {
	if (!v || typeof v !== 'object') return false
	const o = v as Record<string, unknown>
	return isPhoneNumber(o.to) && typeof o.body === 'string'
}

/**
 * Validate (assert) outbound text message params.
 */
export function assertSendTextParams(v: unknown): asserts v is SendTextParams {
	if (!isSendTextParams(v)) {
		throw new ValidationError('Invalid SendTextParams object')
	}
}

/**
 * Guard for normalized webhook message event(s).
 * (Currently very shallow; will expand as event model is enriched.)
 */
export function isWebhookMessageEvent(v: unknown): v is WebhookEvent {
	if (!v || typeof v !== 'object') return false
	const o = v as Record<string, unknown>
	if (o.object !== 'whatsapp_business_account') return false
	const t = (o as { type?: unknown }).type
	if (typeof t !== 'string') return false
	// Accept known discriminators (unknown also allowed to preserve forward compatibility)
	return [
		'message:text',
		'message:image',
		'message:document',
		'message:audio',
		'message:video',
		'message:sticker',
		'message:location',
		'message:interactive:list_reply',
		'message:interactive:button_reply',
		'message:reaction',
		'message:contacts',
		'message:order',
		'status',
		'unknown',
	].includes(t)
}

/**
 * Backwards compatible alias + clearer naming.
 */
export const isWebhookEvent: (v: unknown) => v is WebhookEvent =
	isWebhookMessageEvent

/**
 * Assert a collection of webhook events.
 */
export function assertWebhookMessageEvents(
	v: unknown,
): asserts v is WebhookEvent[] {
	if (!Array.isArray(v) || !v.every(isWebhookMessageEvent)) {
		throw new ValidationError('Invalid webhook events collection')
	}
}

/**
 * Alias with clearer semantic naming.
 */
export function assertWebhookEvents(v: unknown): asserts v is WebhookEvent[] {
	return assertWebhookMessageEvents(v)
}

/**
 * Outbound payload shape quick check (only for internal defensive use when building JSON).
 * This is intentionally narrow; further message types will introduce richer builders later.
 */
interface OutboundTextPayloadShape {
	messaging_product: unknown
	type: unknown
	to: unknown
	text?: { body?: unknown }
}
export function validateOutboundTextPayload(payload: unknown): void {
	const p = payload as OutboundTextPayloadShape | null
	if (
		!p ||
		p.messaging_product !== 'whatsapp' ||
		p.type !== 'text' ||
		!isPhoneNumber(p.to) ||
		!p.text ||
		typeof p.text.body !== 'string'
	) {
		throw new ValidationError('Malformed outbound text message payload')
	}
}

/**
 * Validate outbound media (image/document) payload.
 * Ensures minimal shape correctness before sending.
 */
interface OutboundMediaImage {
	id?: unknown
}
interface OutboundMediaDocument {
	id?: unknown
}
interface OutboundMediaPayloadShape {
	messaging_product: unknown
	type: unknown
	to: unknown
	image?: OutboundMediaImage
	document?: OutboundMediaDocument
}
export function validateOutboundMediaPayload(payload: unknown): void {
	const p = payload as OutboundMediaPayloadShape | null
	if (
		!p ||
		p.messaging_product !== 'whatsapp' ||
		!isPhoneNumber(p.to) ||
		(p.type !== 'image' && p.type !== 'document')
	) {
		throw new ValidationError('Malformed outbound media message payload')
	}
	if (p.type === 'image') {
		if (
			!p.image ||
			typeof p.image !== 'object' ||
			typeof p.image.id !== 'string'
		) {
			throw new ValidationError('Malformed image message payload')
		}
	} else if (p.type === 'document') {
		if (
			!p.document ||
			typeof p.document !== 'object' ||
			typeof p.document.id !== 'string'
		) {
			throw new ValidationError('Malformed document message payload')
		}
	}
}
