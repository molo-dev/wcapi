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
import { HTTPError } from '../errors/index.js'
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
			body: form as any,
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
