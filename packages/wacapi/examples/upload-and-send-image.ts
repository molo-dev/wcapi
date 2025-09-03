/**
 * Example: Upload an image (fetched from a URL) and send it by media id.
 *
 * Env:
 *  WHATSAPP_TOKEN
 *  WHATSAPP_PHONE_ID
 *  WHATSAPP_TO (optional, default +15551234567)
 *  IMAGE_URL (optional, default https://via.placeholder.com/600/09f/fff.jpg)
 *
 * Run:
 *  WHATSAPP_TOKEN=<token> WHATSAPP_PHONE_ID=<id> bun run packages/wacapi/examples/upload-and-send-image.ts
 */

import { createClient } from 'wacapi'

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

	const to = process.env.WHATSAPP_TO || '+15551234567'
	const imageUrl =
		process.env.IMAGE_URL || 'https://via.placeholder.com/600/09f/fff.jpg'
	console.log('Fetching image:', imageUrl)
	const arr = await fetch(imageUrl).then((r) => r.arrayBuffer())

	console.log('Uploading media...')
	const { id: mediaId } = await client.uploadMedia({
		data: arr,
		contentType: 'image/jpeg',
		filename: 'example.jpg',
	})
	console.log('Uploaded media id:', mediaId)

	console.log('Sending image message...')
	const res = await client.sendImageByMediaId({
		to,
		mediaId,
		caption: 'Sent via wacapi example',
	})
	console.log('Send image response:', res)
}

main().catch((err) => {
	console.error(err)
	process.exit(1)
})
