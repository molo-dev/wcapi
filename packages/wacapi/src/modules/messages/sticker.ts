import type { WhatsAppClient } from '../../core/client.js'
import { assertPhoneNumber } from '../../types/guards.js'
import { buildReplyContext } from './shared.js'
import type { StickerMessage } from './types.js'
import { validateOutboundMessage } from './validators.js'

export interface SendStickerParams {
	to: string
	mediaId?: string
	mediaLink?: string
	replyToMessageId?: string
}

export async function sendSticker(
	client: WhatsAppClient,
	params: SendStickerParams,
): Promise<unknown> {
	assertPhoneNumber(params.to, 'to')
	if (
		(params.mediaId && params.mediaLink) ||
		(!params.mediaId && !params.mediaLink)
	) {
		throw new Error('Exactly one of mediaId or mediaLink must be provided')
	}
	const sticker = params.mediaId
		? { id: params.mediaId }
		: { link: params.mediaLink! }
	const payload: StickerMessage = {
		messaging_product: 'whatsapp',
		to: params.to,
		type: 'sticker',
		sticker,
		context: buildReplyContext(params),
	}
	validateOutboundMessage(payload)
	return client.postJson(
		`/${client.phoneNumberId}/messages`,
		payload as unknown as Record<string, unknown>,
	)
}
