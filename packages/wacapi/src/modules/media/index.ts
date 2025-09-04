import type {
	MediaId,
	UploadMediaParams,
	WhatsAppClient,
} from '../../core/client.js'
import { HTTPError } from '../../errors/index.js'

export class MediaModule {
	constructor(private readonly client: WhatsAppClient) {}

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
		return this.client.request('POST', `/${this.client.phoneNumberId}/media`, {
			body: form,
		}) as Promise<{ id: MediaId }>
	}

	async downloadMedia(mediaId: string): Promise<Uint8Array> {
		const meta = await this.client.request<{ url: string }>(
			'GET',
			`/${mediaId}`,
		)
		if (!meta?.url) throw new HTTPError(500, meta, 'Media metadata missing url')
		return this.client.request(
			'GET',
			meta.url.replace('https://graph.facebook.com', ''),
			{ expectBinary: true },
		)
	}
}
