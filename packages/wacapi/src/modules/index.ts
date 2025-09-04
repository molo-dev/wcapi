/**
 * Modular feature surfaces (MessagesModule, MediaModule)
 *
 * This file extracts messaging & media logic out of the monolithic core/client.ts.
 * The WhatsAppClient will compose these modules (client.messages, client.media).
 *
 * NOTE:
 * - core/client.ts will be refactored to:
 *    - expose lightweight public helpers (request, postJson, getters for graphVersion/phoneNumberId)
 *    - delegate legacy inline methods (sendText, sendImageByMediaId, etc.) to these modules for
 *      backwards compatibility in the initial release.
 * - Further message types & richer webhook event parsing will extend MessagesModule.
 */

import type {
	MediaId,
	SendMediaByIdParams,
	SendTextParams,
	UploadMediaParams,
	WhatsAppClient,
} from '../core/client.js'
import { HTTPError, ValidationError } from '../errors/index.js'
import {
	assertPhoneNumber,
	validateOutboundMediaPayload,
	validateOutboundTextPayload,
} from '../types/guards.js'

// Build relative path segments appended to baseUrl() (which already includes /v{version})
function basePhonePath(client: WhatsAppClient): string {
	return `/${client.phoneNumberId}`
}

/**
 * MessagesModule
 *
 * Encapsulates outbound messaging subset (text, image/document by media id).
 * Future expansion: templates, interactive objects, location, contacts, reactions, etc.
 */
export class MessagesModule {
	constructor(private readonly client: WhatsAppClient) {}

	/**
	 * Send a text message
	 * POST /{phone-number-id}/messages
	 */
	async sendText(params: SendTextParams): Promise<unknown> {
		assertPhoneNumber(params.to, 'to')
		const payload = {
			messaging_product: 'whatsapp',
			to: params.to,
			type: 'text',
			text: {
				preview_url: params.previewUrl ?? false,
				body: params.body,
			},
		} as const
		validateOutboundTextPayload(payload)
		return this.client.postJson(
			`${basePhonePath(this.client)}/messages`,
			payload,
		)
	}

	/**
	 * Send an image by previously uploaded media id
	 */
	async sendImageByMediaId(
		params: Omit<SendMediaByIdParams, 'type'>,
	): Promise<unknown> {
		return this.sendMediaById({ ...params, type: 'image' })
	}

	/**
	 * Send a document by previously uploaded media id
	 */
	async sendDocumentByMediaId(
		params: Omit<SendMediaByIdParams, 'type'>,
	): Promise<unknown> {
		return this.sendMediaById({ ...params, type: 'document' })
	}

	/**
	 * Internal helper for media-based messages
	 */
	private async sendMediaById(params: SendMediaByIdParams): Promise<unknown> {
		assertPhoneNumber(params.to, 'to')
		const mediaField =
			params.type === 'image'
				? {
						image: {
							id: params.mediaId,
							caption: params.caption,
						},
					}
				: {
						document: {
							id: params.mediaId,
							caption: params.caption,
							filename: params.filename,
						},
					}

		const payload = {
			messaging_product: 'whatsapp',
			to: params.to,
			type: params.type,
			...mediaField,
		} as const

		validateOutboundMediaPayload(payload)

		return this.client.postJson(
			`${basePhonePath(this.client)}/messages`,
			payload,
		)
	}

	////////////////////////////////////////////
	// Interactive Messages (list & buttons)
	////////////////////////////////////////////

	async sendInteractiveList(
		params: SendInteractiveListParams,
	): Promise<unknown> {
		assertPhoneNumber(params.to, 'to')
		const payload = {
			messaging_product: 'whatsapp',
			to: params.to,
			type: 'interactive',
			interactive: {
				type: 'list',
				header: params.headerText
					? { type: 'text' as const, text: params.headerText }
					: undefined,
				body: { text: params.bodyText },
				footer: params.footerText ? { text: params.footerText } : undefined,
				action: {
					button: params.buttonText,
					sections: params.sections.map((s) => ({
						title: s.title,
						rows: s.rows.map((r) => ({
							id: r.id,
							title: r.title,
							description: r.description,
						})),
					})),
				},
			},
		} as const
		// rudimentary validation
		if (!payload.interactive.action.sections.length) {
			throw new ValidationError(
				'Interactive list requires at least one section',
			)
		}
		return this.client.postJson(
			`${basePhonePath(this.client)}/messages`,
			payload,
		)
	}

	async sendInteractiveButtons(
		params: SendInteractiveButtonsParams,
	): Promise<unknown> {
		assertPhoneNumber(params.to, 'to')
		if (params.buttons.length === 0) {
			throw new ValidationError('At least one button required')
		}
		if (params.buttons.length > 3) {
			throw new ValidationError('WhatsApp allows up to 3 buttons')
		}
		const payload = {
			messaging_product: 'whatsapp',
			to: params.to,
			type: 'interactive',
			interactive: {
				type: 'button',
				header: params.headerText
					? { type: 'text' as const, text: params.headerText }
					: undefined,
				body: { text: params.bodyText },
				footer: params.footerText ? { text: params.footerText } : undefined,
				action: {
					buttons: params.buttons.map((b) => ({
						type: 'reply' as const,
						reply: { id: b.id, title: b.title },
					})),
				},
			},
		} as const
		return this.client.postJson(
			`${basePhonePath(this.client)}/messages`,
			payload,
		)
	}

	////////////////////////////////////////////
	// Typing Indicator
	////////////////////////////////////////////

	/**
	 * Send a typing indicator (and optionally mark a message as read) referencing an inbound message id.
	 * Ref: https://developers.facebook.com/docs/whatsapp/cloud-api/typing-indicators/
	 *
	 * WhatsApp will dismiss the indicator after the next reply or after ~25 seconds.
	 */
	async sendTypingIndicator(
		params: SendTypingIndicatorParams,
	): Promise<{ success: boolean } | unknown> {
		if (!params.messageId) {
			throw new ValidationError('messageId is required for typing indicator')
		}
		// Destination phone number (user) is inferred from message id context; API still expects the target phone number id path only.
		const payload: Record<string, unknown> = {
			messaging_product: 'whatsapp',
			message_id: params.messageId,
			typing_indicator: { type: params.type ?? 'text' },
		}
		if (params.markRead) {
			payload.status = 'read'
		}
		return this.client.postJson(
			`${basePhonePath(this.client)}/messages`,
			payload,
		)
	}
}

// Types for interactive messages
export interface SendInteractiveListParams {
	to: string
	bodyText: string
	buttonText: string
	sections: {
		title?: string
		rows: { id: string; title: string; description?: string }[]
	}[]
	headerText?: string
	footerText?: string
}

export interface SendInteractiveButtonsParams {
	to: string
	bodyText: string
	buttons: { id: string; title: string }[]
	headerText?: string
	footerText?: string
}

export interface SendTypingIndicatorParams {
	/** Inbound WhatsApp message id you are replying to. */
	messageId: string
	/** Currently only documented type is 'text', allow future-safe string. */
	type?: string
	/** Whether to also mark the referenced message as read. */
	markRead?: boolean
}

/**
 * MediaModule
 *
 * Handles upload & retrieval of media.
 * Upload: multipart/form-data (file + type + messaging_product)
 * Download: metadata lookup (/{media-id}) then fetch signed URL.
 */
export class MediaModule {
	constructor(private readonly client: WhatsAppClient) {}

	/**
	 * Upload media and return its id
	 * POST /{phone-number-id}/media (baseUrl already has version)
	 */
	async uploadMedia(params: UploadMediaParams): Promise<{ id: MediaId }> {
		const form = new FormData()
		let blob: Blob
		if (params.data instanceof Blob) {
			blob = params.data
		} else if (params.data instanceof Uint8Array) {
			const ab = new ArrayBuffer(params.data.byteLength)
			new Uint8Array(ab).set(params.data)
			blob = new Blob([ab], { type: params.contentType })
		} else {
			const source = params.data as ArrayBuffer
			const ab = source.slice(0)
			blob = new Blob([ab], { type: params.contentType })
		}
		form.append('file', blob, params.filename ?? 'media')
		form.append('type', params.contentType)
		form.append('messaging_product', 'whatsapp')

		return this.client.request('POST', `${basePhonePath(this.client)}/media`, {
			body: form,
		}) as Promise<{ id: MediaId }>
	}

	/**
	 * Download media by id
	 * Step 1: GET metadata -> { url }
	 * Step 2: GET signed URL (binary)
	 */
	async downloadMedia(mediaId: string): Promise<Uint8Array> {
		const meta = await this.client.request<{ url: string }>(
			`GET`,
			`/${mediaId}`,
		)
		if (!meta?.url) {
			throw new HTTPError(500, meta, 'Media metadata missing url')
		}
		return this.client.request(
			'GET',
			meta.url.replace('https://graph.facebook.com', ''),
			{
				expectBinary: true,
			},
		)
	}
}
