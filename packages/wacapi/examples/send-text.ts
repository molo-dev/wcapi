/**
 * Example: Send a simple text message using the functional helper.
 *
 * Usage:
 *  WHATSAPP_TOKEN=<token> WHATSAPP_PHONE_ID=<phoneNumberId> bun run examples/send-text.ts
 */

import { createClient, sendTextMessage, setDefaultClient } from 'wacapi'

async function main() {
	const accessToken = process.env.WHATSAPP_TOKEN
	const phoneNumberId = process.env.WHATSAPP_PHONE_ID
	if (!accessToken || !phoneNumberId) {
		console.error('Missing WHATSAPP_TOKEN or WHATSAPP_PHONE_ID env vars')
		process.exit(1)
	}

	const client = createClient({
		accessToken,
		phoneNumberId,
	})
	setDefaultClient(client)

	const to = process.env.WHATSAPP_TO || '+15551234567'
	const body = 'Hello from wacapi examples!'

	const res = await sendTextMessage({ to, body })
	console.log('Sent text message response:', res)
}

main().catch((err) => {
	console.error(err)
	process.exit(1)
})
