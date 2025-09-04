import type { WhatsAppClient } from '../../core/client.js'
import { ValidationError } from '../../errors/index.js'

/** Mark an inbound message as read (sends a read receipt). */
export async function markMessageRead(
	client: WhatsAppClient,
	messageId: string,
): Promise<unknown> {
	if (typeof messageId !== 'string' || messageId.length === 0) {
		throw new ValidationError('messageId must be a non-empty string')
	}
	const payload = {
		messaging_product: 'whatsapp' as const,
		status: 'read' as const,
		message_id: messageId,
	}
	return client.postJson(
		`/${client.phoneNumberId}/messages`,
		payload as unknown as Record<string, unknown>,
	)
}
