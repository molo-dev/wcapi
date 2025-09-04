import type { SendTextParams, WhatsAppClient } from '../../core/client.js'
import { assertPhoneNumber } from '../../types/guards.js'
import { buildReplyContext } from './shared.js'
import type { TextMessage } from './types.js'
import { validateOutboundMessage } from './validators.js'

export async function sendTextMessage(
	client: WhatsAppClient,
	params: SendTextParams,
): Promise<unknown> {
	assertPhoneNumber(params.to, 'to')
	const payload: TextMessage = {
		messaging_product: 'whatsapp',
		to: params.to,
		type: 'text',
		text: { body: params.body, preview_url: params.previewUrl ?? false },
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
