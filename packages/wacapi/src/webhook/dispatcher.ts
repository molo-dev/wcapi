/**
 * Minimal in-memory dispatcher for parsed webhook events.
 *
 * Each parsed event exposes a discriminated `type` string, e.g.:
 *  - message:text
 *  - message:image
 *  - message:document
 *  - status
 *  - unknown
 *
 * A special "*" wildcard receives all events.
 *
 * NOTE: This is intentionally lightweight (no backpressure / queueing). Users can
 * wrap this with their own task runners or async job systems if desired.
 */

import type { WebhookEvent } from './verify.js'

export type WebhookEventType =
	| 'message:text'
	| 'message:image'
	| 'message:document'
	| 'message:location'
	| 'message:interactive:list_reply'
	| 'message:interactive:button_reply'
	| 'message:reaction'
	| 'message:contacts'
	| 'status'
	| 'unknown'
	| '*'

export type WebhookEventHandler<E extends WebhookEvent = WebhookEvent> = (
	event: E,
) => void | Promise<void>

// (Removed unused HandlerEntry interface)

export class WebhookEventDispatcher {
	private readonly handlers: Map<WebhookEventType, Set<WebhookEventHandler>> =
		new Map()

	on<T extends WebhookEvent>(
		type: WebhookEventType,
		handler: WebhookEventHandler<T>,
	): this {
		if (!this.handlers.has(type)) this.handlers.set(type, new Set())
		this.handlers.get(type)?.add(handler as WebhookEventHandler)
		return this
	}

	off<T extends WebhookEvent>(
		type: WebhookEventType,
		handler: WebhookEventHandler<T>,
	): this {
		this.handlers.get(type)?.delete(handler as WebhookEventHandler)
		return this
	}

	once<T extends WebhookEvent>(
		type: WebhookEventType,
		handler: WebhookEventHandler<T>,
	): this {
		const wrap: WebhookEventHandler = (e) => {
			// Remove before invoking to guarantee single delivery even if handler throws.
			this.off(type, wrap)
			return handler(e as T)
		}
		return this.on(type, wrap)
	}

	clear(type?: WebhookEventType): this {
		if (type) {
			this.handlers.get(type)?.clear()
		} else {
			this.handlers.clear()
		}
		return this
	}

	async emit(event: WebhookEvent): Promise<void> {
		const list: WebhookEventHandler[] = []
		const specific = this.handlers.get(event.type as WebhookEventType)
		if (specific) list.push(...specific)
		const wildcard = this.handlers.get('*')
		if (wildcard) list.push(...wildcard)

		// Fire all handlers (sequential to preserve ordering).
		for (const h of list) {
			// Await each to allow backpressure if user desires.
			await h(event)
		}
	}

	listenerCount(type?: WebhookEventType): number {
		if (type) return this.handlers.get(type)?.size ?? 0
		let total = 0
		for (const set of this.handlers.values()) total += set.size
		return total
	}
}

/**
 * Convenience factory.
 */
export function createWebhookEventDispatcher(): WebhookEventDispatcher {
	return new WebhookEventDispatcher()
}
