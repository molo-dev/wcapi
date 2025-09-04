import type { WhatsAppClient } from '../../core/client.js'
import { assertPhoneNumber } from '../../types/guards.js'
import { buildReplyContext } from './shared.js'
import type { VideoMessage } from './types.js'
import { validateOutboundMessage } from './validators.js'

export interface SendVideoParams {
	to: string
	mediaId: string
	caption?: string
	replyToMessageId?: string
}

export async function sendVideo(
	client: WhatsAppClient,
	params: SendVideoParams,
): Promise<unknown> {
	assertPhoneNumber(params.to, 'to')
	const payload: VideoMessage = {
		messaging_product: 'whatsapp',
		to: params.to,
		type: 'video',
		video: { id: params.mediaId, caption: params.caption },
		context: buildReplyContext(params),
	}
	validateOutboundMessage(payload)
	return client.postJson(
		`/${client.phoneNumberId}/messages`,
		payload as unknown as Record<string, unknown>,
	)
}
