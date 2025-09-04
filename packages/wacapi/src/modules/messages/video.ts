import type { WhatsAppClient } from '../../core/client.js'
import { assertPhoneNumber } from '../../types/guards.js'
import { buildReplyContext } from './shared.js'
import type { VideoMessage } from './types.js'
import { validateOutboundMessage } from './validators.js'

export interface SendVideoParams {
	to: string
	mediaId?: string
	mediaLink?: string
	caption?: string
	replyToMessageId?: string
}

export async function sendVideo(
	client: WhatsAppClient,
	params: SendVideoParams,
): Promise<unknown> {
	assertPhoneNumber(params.to, 'to')
	if (
		(params.mediaId && params.mediaLink) ||
		(!params.mediaId && !params.mediaLink)
	) {
		throw new Error('Exactly one of mediaId or mediaLink must be provided')
	}
	const video = params.mediaId
		? { id: params.mediaId, caption: params.caption }
		: { link: params.mediaLink!, caption: params.caption }
	const payload: VideoMessage = {
		messaging_product: 'whatsapp',
		to: params.to,
		type: 'video',
		video,
		context: buildReplyContext(params),
	}
	validateOutboundMessage(payload)
	return client.postJson(
		`/${client.phoneNumberId}/messages`,
		payload as unknown as Record<string, unknown>,
	)
}
