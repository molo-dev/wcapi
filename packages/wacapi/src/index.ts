/**
 * Public barrel exports for the wacapi library
 * Re-exports the WhatsAppClient, helper factory / functional APIs, and webhook utilities.
 */
export {
	createClient,
	getDefaultClient,
	type MediaId,
	type RequestHooksContext,
	type RequestLifecycleHooks,
	type RetryPolicy,
	type SendMediaByIdParams,
	type SendTextParams,
	sendTextMessage,
	setDefaultClient,
	type UploadMediaParams,
	WhatsAppClient,
	type WhatsAppClientConfig,
} from './core/client.js'
// Diagnostics
export { diagnoseWhatsAppPathError } from './diagnostics.js'
export {
	BaseWhatsAppError,
	HTTPError,
	isBaseWhatsAppError,
	isHTTPError,
	isRateLimitError,
	isTimeoutError,
	isValidationError,
	isWebhookSignatureError,
	RateLimitError,
	TimeoutError,
	ValidationError,
	WebhookSignatureError,
} from './errors/index.js'
export {
	MediaModule,
	MessagesModule,
	type SendAudioParams,
	type SendContactsParams,
	type SendInteractiveButtonsParams,
	type SendInteractiveListParams,
	type SendLocationParams,
	type SendLocationRequestParams,
	type SendReactionParams,
	type SendStickerParams,
	type SendTemplateMessageParams,
	type SendTypingIndicatorParams,
	type SendVideoParams,
} from './modules/index.js'
export {
	assertPhoneNumber,
	assertSendTextParams,
	assertWebhookEvents,
	assertWebhookMessageEvents,
	isPhoneNumber,
	isSendTextParams,
	isWebhookEvent,
	isWebhookMessageEvent,
	validateOutboundMediaPayload,
	validateOutboundTextPayload,
} from './types/guards.js'
export {
	createWebhookEventDispatcher,
	WebhookEventDispatcher,
	type WebhookEventType,
} from './webhook/dispatcher.js'
export {
	assertValidWebhookSignature,
	computeWebhookSignature,
	type MessageAudioEvent,
	type MessageContactsEvent,
	type MessageInteractiveButtonReplyEvent,
	type MessageInteractiveListReplyEvent,
	type MessageLocationEvent,
	type MessageOrderEvent,
	type MessageReactionEvent,
	type MessageStickerEvent,
	type MessageVideoEvent,
	parseWebhookPayload,
	verifyWebhookChallenge,
	verifyWebhookSignature,
	type WebhookEvent,
	type WebhookMessageEvent,
} from './webhook/verify.js'

/* duplicate guard exports removed */

/**
 * Additional convenience functional APIs beyond sendTextMessage
 */
import {
	getDefaultClient,
	type MediaId,
	type SendMediaByIdParams,
	type UploadMediaParams,
	type WhatsAppClient,
} from './core/client.js'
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
} from './modules/index.js'
// Internal runtime validation helper (not re-exported)
import { validateOutboundMessage } from './modules/messages/validators.js'

export async function sendImageMessage(
	params: Omit<SendMediaByIdParams, 'type' | 'filename'>,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.sendImageByMediaId(params)
}

export async function sendDocumentMessage(
	params: Omit<SendMediaByIdParams, 'type'>,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.sendDocumentByMediaId(params)
}

export async function uploadMedia(
	params: UploadMediaParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<{ id: MediaId }> {
	return client.uploadMedia(params)
}

export async function downloadMedia(
	mediaId: string,
	client: WhatsAppClient = getDefaultClient(),
): Promise<Uint8Array> {
	return client.downloadMedia(mediaId)
}

export async function sendInteractiveListMessage(
	params:
		| SendInteractiveListParams
		| {
				to: string
				body?: string
				bodyText?: string
				buttonText: string
				rows?: { id: string; title: string; description?: string }[]
				sections?: SendInteractiveListParams['sections']
				headerText?: string
				footerText?: string
		  },
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	const p = params as SendInteractiveListParams & {
		body?: string
		rows?: { id: string; title: string; description?: string }[]
	}
	const bodyText = p.bodyText ?? p.body ?? ''
	const sections = p.sections
		? p.sections
		: p.rows?.length
			? [{ title: undefined, rows: p.rows }]
			: []
	return client.messages.sendInteractiveList({
		to: p.to,
		bodyText,
		buttonText: p.buttonText,
		sections,
		headerText: p.headerText,
		footerText: p.footerText,
	})
}

export async function sendInteractiveButtonsMessage(
	params: SendInteractiveButtonsParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.messages.sendInteractiveButtons(params)
}

// Backwards-compatible alias (older demo code referenced reply naming)
export async function sendInteractiveReplyButtonsMessage(
	params: SendInteractiveButtonsParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return sendInteractiveButtonsMessage(params, client)
}

export async function sendLocationRequestMessage(
	params: SendLocationRequestParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.messages.sendLocationRequest(params)
}

export async function sendTypingIndicator(
	params: SendTypingIndicatorParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.sendTypingIndicator(params)
}

export async function sendReactionMessage(
	params: SendReactionParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.messages.sendReaction(params)
}

export async function sendLocationMessage(
	params: SendLocationParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.messages.sendLocation(params)
}

export async function sendContactsMessage(
	params: SendContactsParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.messages.sendContacts(params)
}

export async function sendAudioMessage(
	params: SendAudioParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.messages.sendAudio(params)
}

export async function sendVideoMessage(
	params: SendVideoParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.messages.sendVideo(params)
}

export async function sendStickerMessage(
	params: SendStickerParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.messages.sendSticker(params)
}

export async function sendTemplateMessage(
	params: SendTemplateMessageParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.messages.sendTemplateMessage(params)
}

export async function markMessageRead(
	messageId: string,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.messages.markMessageRead(messageId)
}

// Low-level escape hatch allowing full typed payload (validated) submission.
// Accepts any OutboundMessage shape (including context) and posts it directly.
// Users should prefer specific helpers; this exists for forward compatibility.
export async function sendMessage(
	payload: import('./modules/messages/types.js').OutboundMessage,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	// runtime validation reuse (now statically imported to avoid duplicate export emission in bundler)
	validateOutboundMessage(payload)
	return client.postJson(
		`/${client.phoneNumberId}/messages`,
		payload as unknown as Record<string, unknown>,
	)
}
