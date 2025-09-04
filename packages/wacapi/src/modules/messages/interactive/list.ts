import type { WhatsAppClient } from '../../../core/client.js'
import { ValidationError } from '../../../errors/index.js'
import { assertPhoneNumber } from '../../../types/guards.js'
import { buildReplyContext } from '../shared.js'
import type { InteractiveListMessage } from '../types.js'
import { validateOutboundMessage } from '../validators.js'

export interface SendInteractiveListParams {
	to: string
	bodyText: string
	buttonText: string
	sections: {
		title?: string
		rows: { id: string; title: string; description?: string }[]
	}[]
	headerText?: string
	footerText?: string
	replyToMessageId?: string
}

export async function sendInteractiveList(
	client: WhatsAppClient,
	params: SendInteractiveListParams,
): Promise<unknown> {
	assertPhoneNumber(params.to, 'to')
	const payload: InteractiveListMessage = {
		messaging_product: 'whatsapp',
		to: params.to,
		type: 'interactive',
		interactive: {
			type: 'list',
			header: params.headerText
				? { type: 'text', text: params.headerText }
				: undefined,
			body: { text: params.bodyText },
			footer: params.footerText ? { text: params.footerText } : undefined,
			action: {
				button: params.buttonText,
				sections: params.sections.map((s) => ({
					title: s.title,
					rows: s.rows.map((r) => ({
						id: r.id,
						title: r.title,
						description: r.description,
					})),
				})),
			},
		},
		context: buildReplyContext(params),
	}
	if (!payload.interactive.action.sections.length) {
		throw new ValidationError('Interactive list requires at least one section')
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
