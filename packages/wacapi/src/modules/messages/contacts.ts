import type { WhatsAppClient } from '../../core/client.js'
import { assertPhoneNumber } from '../../types/guards.js'
import { buildReplyContext } from './shared.js'
import type { ContactsMessage } from './types.js'
import { validateOutboundMessage } from './validators.js'

export interface ContactEntry {
	name: { formatted_name: string; first_name?: string; last_name?: string }
	phones?: { phone: string; type?: string }[]
	emails?: { email: string; type?: string }[]
}

export interface SendContactsParams {
	to: string
	contacts: ContactEntry[]
	replyToMessageId?: string
}

export async function sendContacts(
	client: WhatsAppClient,
	params: SendContactsParams,
): Promise<unknown> {
	assertPhoneNumber(params.to, 'to')
	const payload: ContactsMessage = {
		messaging_product: 'whatsapp',
		to: params.to,
		type: 'contacts',
		contacts: params.contacts.map((c) => ({
			name: c.name,
			phones: c.phones,
			emails: c.emails,
		})),
		context: buildReplyContext(params),
	}
	validateOutboundMessage(payload)
	return client.postJson(
		`/${client.phoneNumberId}/messages`,
		payload as unknown as Record<string, unknown>,
	)
}
