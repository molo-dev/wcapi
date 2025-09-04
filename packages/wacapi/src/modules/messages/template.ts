import type { WhatsAppClient } from '../../core/client.js'
import { assertPhoneNumber } from '../../types/guards.js'
import { buildReplyContext } from './shared.js'
import type { TemplateComponent, TemplateMessage } from './types.js'
import { validateOutboundMessage } from './validators.js'

export interface SendTemplateMessageParams {
	to: string
	name: string
	language: string
	components?: TemplateComponent[]
	replyToMessageId?: string
}

export async function sendTemplateMessage(
	client: WhatsAppClient,
	params: SendTemplateMessageParams,
): Promise<unknown> {
	assertPhoneNumber(params.to, 'to')
	const payload: TemplateMessage = {
		messaging_product: 'whatsapp',
		to: params.to,
		type: 'template',
		template: {
			name: params.name,
			language: { code: params.language },
			components: params.components?.length ? params.components : undefined,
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
