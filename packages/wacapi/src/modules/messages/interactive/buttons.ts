import type { WhatsAppClient } from '../../../core/client.js'
import { ValidationError } from '../../../errors/index.js'
import { assertPhoneNumber } from '../../../types/guards.js'
import { buildReplyContext } from '../shared.js'
import type { InteractiveButtonsMessage } from '../types.js'
import { validateOutboundMessage } from '../validators.js'

export interface SendInteractiveButtonsParams {
	to: string
	bodyText: string
	buttons: { id: string; title: string }[]
	headerText?: string
	footerText?: string
	replyToMessageId?: string
}

export async function sendInteractiveButtons(
	client: WhatsAppClient,
	params: SendInteractiveButtonsParams,
): Promise<unknown> {
	assertPhoneNumber(params.to, 'to')
	if (params.buttons.length === 0)
		throw new ValidationError('At least one button required')
	if (params.buttons.length > 3)
		throw new ValidationError('WhatsApp allows up to 3 buttons')
	const payload: InteractiveButtonsMessage = {
		messaging_product: 'whatsapp',
		to: params.to,
		type: 'interactive',
		interactive: {
			type: 'button',
			header: params.headerText
				? { type: 'text', text: params.headerText }
				: undefined,
			body: { text: params.bodyText },
			footer: params.footerText ? { text: params.footerText } : undefined,
			action: {
				buttons: params.buttons.map((b) => ({
					type: 'reply',
					reply: { id: b.id, title: b.title },
				})),
			},
		},
		context: buildReplyContext(params),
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
