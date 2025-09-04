import type { WhatsAppClient } from '../../core/client.js'
import { assertPhoneNumber } from '../../types/guards.js'
import { buildReplyContext } from './shared.js'
import type { AudioMessage } from './types.js'
import { validateOutboundMessage } from './validators.js'

export interface SendAudioParams {
	to: string
	mediaId: string
	replyToMessageId?: string
}

export async function sendAudio(
	client: WhatsAppClient,
	params: SendAudioParams,
): Promise<unknown> {
	assertPhoneNumber(params.to, 'to')
	const payload: AudioMessage = {
		messaging_product: 'whatsapp',
		to: params.to,
		type: 'audio',
		audio: { id: params.mediaId },
		context: buildReplyContext(params),
	}
	validateOutboundMessage(payload)
	return client.postJson(
		`/${client.phoneNumberId}/messages`,
		payload as unknown as Record<string, unknown>,
	)
}
