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
	type SendInteractiveButtonsParams,
	type SendInteractiveListParams,
	type SendTypingIndicatorParams,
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
	type MessageContactsEvent,
	type MessageInteractiveButtonReplyEvent,
	type MessageInteractiveListReplyEvent,
	type MessageLocationEvent,
	type MessageReactionEvent,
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
	SendInteractiveButtonsParams,
	SendInteractiveListParams,
	SendTypingIndicatorParams,
} from './modules/index.js'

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

export async function sendTypingIndicator(
	params: SendTypingIndicatorParams,
	client: WhatsAppClient = getDefaultClient(),
): Promise<unknown> {
	return client.sendTypingIndicator(params)
}
