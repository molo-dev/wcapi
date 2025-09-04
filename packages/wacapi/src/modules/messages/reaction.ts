import type { WhatsAppClient } from '../../core/client.js'
import { ValidationError } from '../../errors/index.js'
import { buildReplyContext } from './shared.js'
import type { ReactionMessage } from './types.js'
import { validateOutboundMessage } from './validators.js'

export interface SendReactionParams {
	to: string
	messageId: string
	emoji: string
	replyToMessageId?: string
}

export async function sendReaction(
	client: WhatsAppClient,
	params: SendReactionParams,
): Promise<unknown> {
	if (!params.messageId) throw new ValidationError('messageId required')
	if (!params.emoji) throw new ValidationError('emoji required')
	const payload: ReactionMessage = {
		messaging_product: 'whatsapp',
		to: params.to,
		type: 'reaction',
		reaction: { message_id: params.messageId, emoji: params.emoji },
		context: buildReplyContext(params),
	}
	validateOutboundMessage(payload)
	return client.postJson(
		`/${client.phoneNumberId}/messages`,
		payload as unknown as Record<string, unknown>,
	)
}
