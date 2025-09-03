import type { HTTPError } from './errors/index.js'

/**
 * Diagnose common WhatsApp Graph API errors and provide actionable guidance.
 * Focus: error code 2500 (Unknown path components) when calling /{phone-number-id}/messages.
 */
export function diagnoseWhatsAppPathError(
	err: unknown,
	phoneNumberId?: string,
): string | undefined {
	if (!err || typeof err !== 'object') return
	// Narrow a possible HTTPError-like shape without using any
	const maybe = err as Partial<HTTPError> & { code?: unknown }
	if (maybe.code !== 'HTTP_ERROR') return
	const graph = maybe.graph as HTTPError['graph'] | undefined
	if (!graph || graph.code !== 2500) return
	const msg = graph.message || ''
	if (!/Unknown path components: \/\d+\/messages/.test(msg)) return
	const extractedId = extractIdFromMessage(msg)
	const id = phoneNumberId || extractedId
	const lines: string[] = []
	lines.push(
		'Graph error 2500 (Unknown path components) during /messages call.',
	)
	if (id) lines.push(`Phone Number ID in use: ${id}`)
	lines.push('Likely causes:')
	lines.push(
		'- Provided ID is not the Phone Number ID (maybe Business / WABA ID).',
	)
	lines.push(
		'- Access token not associated with the WhatsApp business / lacks permissions.',
	)
	lines.push('- Number not fully connected/approved yet.')
	lines.push('- Rare: unsupported Graph version.')
	lines.push('Resolution steps:')
	lines.push(
		'1. GET /{BUSINESS_ID}/phone_numbers?fields=id,display_phone_number,status',
	)
	lines.push('2. Use the returned data[].id as phoneNumberId.')
	lines.push(
		'3. Ensure token scopes: whatsapp_business_messaging, whatsapp_business_management.',
	)
	lines.push(
		'4. Retry call with correct ID and E.164 formatted destination number.',
	)
	return lines.join('\n')
}

function extractIdFromMessage(message: string): string | undefined {
	const m = message.match(/Unknown path components: \/(\d+)\/messages/)
	return m?.[1]
}
