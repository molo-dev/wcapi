/**
 * Public barrel exports for the wacapi library
 * Re-exports the WhatsAppClient, helper factory / functional APIs, and webhook utilities.
 */
export {
	createClient,
	getDefaultClient,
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
export { MediaModule, MessagesModule } from './modules/index.js'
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
	type SendMediaByIdParams,
	type UploadMediaParams,
	type WhatsAppClient,
} from './core/client.js'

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
): Promise<{ id: unknown }> {
	return client.uploadMedia(params)
}

export async function downloadMedia(
	mediaId: string,
	client: WhatsAppClient = getDefaultClient(),
): Promise<Uint8Array> {
	return client.downloadMedia(mediaId)
}
