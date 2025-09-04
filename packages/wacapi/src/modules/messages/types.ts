// Discriminated outbound message types (initial subset)
import type { WhatsAppClient } from '../../core/client.js'

export interface BaseOutboundMessage {
	messaging_product: 'whatsapp'
	to: string
	/** Optional reply context (replying to an inbound message) */
	context?: { message_id: string }
}

export interface TextMessage extends BaseOutboundMessage {
	type: 'text'
	text: { body: string; preview_url?: boolean }
}

// Media objects can be referenced by previously uploaded media id OR by a direct https URL (link).
// For Cloud API we restrict provider metadata for now (can be extended later if needed).
type IdOnly = { id: string }
type LinkOnly = { link: string }

export interface ImageMessage extends BaseOutboundMessage {
	type: 'image'
	image: (IdOnly | LinkOnly) & { caption?: string }
}

export interface DocumentMessage extends BaseOutboundMessage {
	type: 'document'
	document: (IdOnly | LinkOnly) & { caption?: string; filename?: string }
}

export interface AudioMessage extends BaseOutboundMessage {
	type: 'audio'
	audio: IdOnly | LinkOnly
}

export interface VideoMessage extends BaseOutboundMessage {
	type: 'video'
	video: (IdOnly | LinkOnly) & { caption?: string }
}

export interface StickerMessage extends BaseOutboundMessage {
	type: 'sticker'
	sticker: IdOnly | LinkOnly
}

export interface ReactionMessage extends BaseOutboundMessage {
	type: 'reaction'
	reaction: { message_id: string; emoji: string }
}

export interface LocationMessage extends BaseOutboundMessage {
	type: 'location'
	location: {
		latitude: number
		longitude: number
		name?: string
		address?: string
	}
}

export interface ContactsMessage extends BaseOutboundMessage {
	type: 'contacts'
	contacts: Array<{
		name: {
			formatted_name: string
			first_name?: string
			last_name?: string
		}
		phones?: Array<{ phone: string; type?: string }>
		emails?: Array<{ email: string; type?: string }>
	}>
}

export interface InteractiveListMessage extends BaseOutboundMessage {
	type: 'interactive'
	interactive: {
		type: 'list'
		header?: { type: 'text'; text: string }
		body: { text: string }
		footer?: { text: string }
		action: {
			button: string
			sections: {
				title?: string
				rows: { id: string; title: string; description?: string }[]
			}[]
		}
	}
}

export interface InteractiveButtonsMessage extends BaseOutboundMessage {
	type: 'interactive'
	interactive: {
		type: 'button'
		header?: { type: 'text'; text: string }
		body: { text: string }
		footer?: { text: string }
		action: {
			buttons: {
				type: 'reply'
				reply: { id: string; title: string }
			}[]
		}
	}
}

export interface InteractiveLocationRequestMessage extends BaseOutboundMessage {
	type: 'interactive'
	interactive: {
		type: 'location_request_message'
		body: { text: string }
		action: {
			name: 'send_location'
		}
	}
}

// ----------------------------------
// Template Messages (Outbound)
// ----------------------------------
// Simplified representation of WhatsApp Cloud API template send structure.

export interface TemplateMessage extends BaseOutboundMessage {
	type: 'template'
	template: {
		name: string
		language: { code: string }
		components?: TemplateComponent[]
	}
}

export type TemplateComponent =
	| TemplateHeaderComponent
	| TemplateBodyComponent
	| TemplateButtonComponent

export interface TemplateHeaderComponent {
	type: 'header'
	parameters?: TemplateParameter[]
}

export interface TemplateBodyComponent {
	type: 'body'
	parameters?: TemplateParameter[]
}

export interface TemplateButtonComponent {
	type: 'button'
	sub_type?: 'quick_reply' | 'url'
	index?: string // "0" | "1" | "2"
	parameters?: TemplateParameter[]
}

export type TemplateParameter =
	| { type: 'text'; text: string }
	| { type: 'image'; image: { id: string } }
	| { type: 'document'; document: { id: string } }
	| { type: 'video'; video: { id: string } }

export type OutboundMessage =
	| TextMessage
	| ImageMessage
	| DocumentMessage
	| AudioMessage
	| VideoMessage
	| StickerMessage
	| InteractiveListMessage
	| InteractiveButtonsMessage
	| InteractiveLocationRequestMessage
	| ReactionMessage
	| LocationMessage
	| ContactsMessage
	| TemplateMessage

export type OutboundMessageType = OutboundMessage['type']

export type PostJson = WhatsAppClient['postJson']
