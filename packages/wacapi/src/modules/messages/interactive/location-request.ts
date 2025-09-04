import type { WhatsAppClient } from '../../../core/client.js'
import { ValidationError } from '../../../errors/index.js'
import { assertPhoneNumber } from '../../../types/guards.js'
import { buildReplyContext } from '../shared.js'
import type { InteractiveLocationRequestMessage } from '../types.js'
import { validateOutboundMessage } from '../validators.js'

export interface SendLocationRequestParams {
	to: string
	bodyText: string
	replyToMessageId?: string
}

export async function sendLocationRequest(
	client: WhatsAppClient,
	params: SendLocationRequestParams,
): Promise<unknown> {
	assertPhoneNumber(params.to, 'to')

	if (
		!params.bodyText ||
		typeof params.bodyText !== 'string' ||
		params.bodyText.trim() === ''
	) {
		throw new ValidationError('Location request bodyText cannot be empty')
	}

	const payload: InteractiveLocationRequestMessage = {
		messaging_product: 'whatsapp',
		to: params.to,
		type: 'interactive',
		interactive: {
			type: 'location_request_message',
			body: { text: params.bodyText },
			action: {
				name: 'send_location',
			},
		},
		context: buildReplyContext(params),
	}

	validateOutboundMessage(payload)
	return client.postJson(
		`/${client.phoneNumberId}/messages`,
		payload as unknown as Record<string, unknown>,
	)
}
