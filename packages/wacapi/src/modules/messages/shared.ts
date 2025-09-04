/**
 * Mixin interface enabling reply context across outbound message helper params.
 * When provided, the library will add a WhatsApp Cloud API reply context:
 *   context: { message_id: replyToMessageId }
 */
export interface WithReplyContext {
	/** Inbound WhatsApp message id being replied to (wamid.*). */
	replyToMessageId?: string
}

/** Build the payload context object if a replyToMessageId is present. */
export function buildReplyContext(
	p: WithReplyContext | undefined,
): { message_id: string } | undefined {
	return p?.replyToMessageId ? { message_id: p.replyToMessageId } : undefined
}
