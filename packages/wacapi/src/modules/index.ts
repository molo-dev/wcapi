// New modular exports

export { MediaModule } from './media/index.js'
export * from './messages/index.js'

// Backwards compatibility class wrappers (legacy API surface expected by client)
import type {
	SendMediaByIdParams,
	SendTextParams,
	WhatsAppClient,
} from '../core/client.js'
import { sendAudio } from './messages/audio.js'
import { sendContacts } from './messages/contacts.js'
import type {
	SendAudioParams,
	SendContactsParams,
	SendInteractiveButtonsParams,
	SendInteractiveListParams,
	SendLocationParams,
	SendLocationRequestParams,
	SendReactionParams,
	SendStickerParams,
	SendTemplateMessageParams,
	SendTypingIndicatorParams,
	SendVideoParams,
} from './messages/index.js'
import { sendInteractiveButtons } from './messages/interactive/buttons.js'
import { sendInteractiveList } from './messages/interactive/list.js'
import { sendLocationRequest } from './messages/interactive/location-request.js'
import { sendLocation } from './messages/location.js'
import { sendMediaById } from './messages/media.js'
import { sendReaction } from './messages/reaction.js'
import { markMessageRead } from './messages/read.js'
import { sendSticker } from './messages/sticker.js'
import { sendTemplateMessage } from './messages/template.js'
import { sendTextMessage } from './messages/text.js'
import { sendTypingIndicator } from './messages/typing.js'
import { sendVideo } from './messages/video.js'

export class MessagesModule {
	constructor(private readonly client: WhatsAppClient) {}
	sendText(params: SendTextParams): Promise<unknown> {
		return sendTextMessage(this.client, params)
	}
	sendImageByMediaId(
		params: Omit<SendMediaByIdParams, 'type'>,
	): Promise<unknown> {
		return sendMediaById(this.client, { ...params, type: 'image' })
	}
	sendDocumentByMediaId(
		params: Omit<SendMediaByIdParams, 'type'>,
	): Promise<unknown> {
		return sendMediaById(this.client, { ...params, type: 'document' })
	}
	sendInteractiveList(params: SendInteractiveListParams): Promise<unknown> {
		return sendInteractiveList(this.client, params)
	}
	sendInteractiveButtons(
		params: SendInteractiveButtonsParams,
	): Promise<unknown> {
		return sendInteractiveButtons(this.client, params)
	}
	sendLocationRequest(params: SendLocationRequestParams): Promise<unknown> {
		return sendLocationRequest(this.client, params)
	}
	sendTypingIndicator(params: SendTypingIndicatorParams): Promise<unknown> {
		return sendTypingIndicator(this.client, params)
	}
	sendReaction(params: SendReactionParams): Promise<unknown> {
		return sendReaction(this.client, params)
	}
	sendLocation(params: SendLocationParams): Promise<unknown> {
		return sendLocation(this.client, params)
	}
	sendContacts(params: SendContactsParams): Promise<unknown> {
		return sendContacts(this.client, params)
	}
	sendAudio(params: SendAudioParams): Promise<unknown> {
		return sendAudio(this.client, params)
	}
	sendVideo(params: SendVideoParams): Promise<unknown> {
		return sendVideo(this.client, params)
	}
	sendSticker(params: SendStickerParams): Promise<unknown> {
		return sendSticker(this.client, params)
	}
	sendTemplateMessage(params: SendTemplateMessageParams): Promise<unknown> {
		return sendTemplateMessage(this.client, params)
	}
	markMessageRead(messageId: string): Promise<unknown> {
		return markMessageRead(this.client, messageId)
	}
}
