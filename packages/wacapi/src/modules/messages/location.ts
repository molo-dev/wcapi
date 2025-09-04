import type { WhatsAppClient } from '../../core/client.js'
import { assertPhoneNumber } from '../../types/guards.js'
import { buildReplyContext } from './shared.js'
import type { LocationMessage } from './types.js'
import { validateOutboundMessage } from './validators.js'

export interface SendLocationParams {
	to: string
	latitude: number
	longitude: number
	name?: string
	address?: string
	replyToMessageId?: string
}

export async function sendLocation(
	client: WhatsAppClient,
	params: SendLocationParams,
): Promise<unknown> {
	assertPhoneNumber(params.to, 'to')
	const payload: LocationMessage = {
		messaging_product: 'whatsapp',
		to: params.to,
		type: 'location',
		location: {
			latitude: params.latitude,
			longitude: params.longitude,
			name: params.name,
			address: params.address,
		},
		context: buildReplyContext(params),
	}
	validateOutboundMessage(payload)
	return client.postJson(
		`/${client.phoneNumberId}/messages`,
		payload as unknown as Record<string, unknown>,
	)
}
