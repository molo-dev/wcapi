import type { WhatsAppClient } from '../../core/client.js'
import { assertPhoneNumber } from '../../types/guards.js'
import { buildReplyContext } from './shared.js'
import type { StickerMessage } from './types.js'
import { validateOutboundMessage } from './validators.js'

export interface SendStickerParams {
	to: string
	mediaId: string
	replyToMessageId?: string
}

export async function sendSticker(
	client: WhatsAppClient,
	params: SendStickerParams,
): Promise<unknown> {
	assertPhoneNumber(params.to, 'to')
	const payload: StickerMessage = {
		messaging_product: 'whatsapp',
		to: params.to,
		type: 'sticker',
		sticker: { id: params.mediaId },
		context: buildReplyContext(params),
	}
	validateOutboundMessage(payload)
	return client.postJson(
		`/${client.phoneNumberId}/messages`,
		payload as unknown as Record<string, unknown>,
	)
}
