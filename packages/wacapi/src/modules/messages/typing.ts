import type { WhatsAppClient } from '../../core/client.js'
import { ValidationError } from '../../errors/index.js'

export interface SendTypingIndicatorParams {
	messageId: string
	type?: string
	markRead?: boolean
}

export async function sendTypingIndicator(
	client: WhatsAppClient,
	params: SendTypingIndicatorParams,
): Promise<unknown> {
	if (!params.messageId)
		throw new ValidationError('messageId is required for typing indicator')
	const payload: Record<string, unknown> = {
		messaging_product: 'whatsapp',
		message_id: params.messageId,
		typing_indicator: { type: params.type ?? 'text' },
	}
	if (params.markRead) payload.status = 'read'
	return client.postJson(`/${client.phoneNumberId}/messages`, payload)
}
