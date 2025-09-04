import type { SendMediaByIdParams, WhatsAppClient } from '../../core/client.js'
import { assertPhoneNumber } from '../../types/guards.js'
import { buildReplyContext } from './shared.js'
import type { DocumentMessage, ImageMessage } from './types.js'
import { validateOutboundMessage } from './validators.js'

export async function sendMediaById(
	client: WhatsAppClient,
	params: SendMediaByIdParams,
): Promise<unknown> {
	assertPhoneNumber(params.to, 'to')
	if (
		(params.mediaId && params.mediaLink) ||
		(!params.mediaId && !params.mediaLink)
	) {
		throw new Error('Exactly one of mediaId or mediaLink must be provided')
	}
	const base = {
		messaging_product: 'whatsapp' as const,
		to: params.to,
		context: buildReplyContext(params),
	}
	const mediaRef = params.mediaId
		? { id: params.mediaId, caption: params.caption }
		: { link: params.mediaLink!, caption: params.caption }
	const payload: ImageMessage | DocumentMessage =
		params.type === 'image'
			? {
					...base,
					type: 'image',
					image: mediaRef,
				}
			: {
					...base,
					type: 'document',
					document: {
						...(params.mediaId
							? { id: params.mediaId }
							: { link: params.mediaLink! }),
						caption: params.caption,
						filename: params.filename,
					},
				}
	validateOutboundMessage(payload)
	return client.postJson(
		`${basePhonePath(client)}/messages`,
		payload as unknown as Record<string, unknown>,
	)
}

function basePhonePath(client: WhatsAppClient): string {
	return `/${client.phoneNumberId}`
}
