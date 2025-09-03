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
			`Invalid phone number format for ${fieldName}: ${value as any}`,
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
	return (
		o.object === 'whatsapp_business_account' &&
		typeof (o as any).type === 'string'
	)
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
export function validateOutboundTextPayload(payload: any): void {
	if (
		!payload ||
		payload.messaging_product !== 'whatsapp' ||
		payload.type !== 'text' ||
		!isPhoneNumber(payload.to) ||
		!payload.text ||
		typeof payload.text.body !== 'string'
	) {
		throw new ValidationError('Malformed outbound text message payload')
	}
}

/**
 * Validate outbound media (image/document) payload.
 * Ensures minimal shape correctness before sending.
 */
export function validateOutboundMediaPayload(payload: any): void {
	if (
		!payload ||
		payload.messaging_product !== 'whatsapp' ||
		!isPhoneNumber(payload.to) ||
		(payload.type !== 'image' && payload.type !== 'document')
	) {
		throw new ValidationError('Malformed outbound media message payload')
	}
	if (payload.type === 'image') {
		if (
			!payload.image ||
			typeof payload.image !== 'object' ||
			typeof payload.image.id !== 'string'
		) {
			throw new ValidationError('Malformed image message payload')
		}
	} else if (payload.type === 'document') {
		if (
			!payload.document ||
			typeof payload.document !== 'object' ||
			typeof payload.document.id !== 'string'
		) {
			throw new ValidationError('Malformed document message payload')
		}
	}
}
