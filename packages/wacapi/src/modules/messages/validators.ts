import { ValidationError } from '../../errors/index.js'
import type { OutboundMessage } from './types.js'

export function validateOutboundMessage(msg: OutboundMessage): void {
	// shared basic checks
	if (
		msg.context &&
		(!msg.context.message_id || typeof msg.context.message_id !== 'string')
	) {
		throw new ValidationError(
			'context.message_id must be a non-empty string when context is provided',
		)
	}
	switch (msg.type) {
		case 'text': {
			if (!msg.text.body || typeof msg.text.body !== 'string') {
				throw new ValidationError('Text body cannot be empty')
			}
			if (msg.text.body.length > 4096) {
				throw new ValidationError('Text body exceeds 4096 characters')
			}
			break
		}
		case 'image': {
			validateIdOrLink('image', msg.image, {
				allowCaption: true,
			})
			break
		}
		case 'document': {
			validateIdOrLink('document', msg.document, {
				allowCaption: true, // WhatsApp docs: captions currently not supported for document media (Cloud API) but we allow and rely on server side enforcement; could tighten later.
			})
			break
		}
		case 'audio': {
			validateIdOrLink('audio', msg.audio, { allowCaption: false })
			break
		}
		case 'video': {
			validateIdOrLink('video', msg.video, { allowCaption: true })
			break
		}
		case 'sticker': {
			validateIdOrLink('sticker', msg.sticker, { allowCaption: false })
			break
		}
		case 'reaction': {
			if (!msg.reaction.message_id)
				throw new ValidationError('Reaction requires message_id')
			if (!msg.reaction.emoji || msg.reaction.emoji.length === 0) {
				throw new ValidationError('Reaction requires emoji')
			}
			if (msg.reaction.emoji.length > 10) {
				// crude upper bound to avoid huge strings masquerading as emoji
				throw new ValidationError('Emoji length suspiciously long')
			}
			break
		}
		case 'location': {
			const { latitude, longitude } = msg.location
			if (typeof latitude !== 'number' || typeof longitude !== 'number') {
				throw new ValidationError('Location latitude/longitude must be numbers')
			}
			if (latitude < -90 || latitude > 90)
				throw new ValidationError('Latitude out of range')
			if (longitude < -180 || longitude > 180)
				throw new ValidationError('Longitude out of range')
			break
		}
		case 'contacts': {
			if (!Array.isArray(msg.contacts) || msg.contacts.length === 0) {
				throw new ValidationError('At least one contact required')
			}
			for (const c of msg.contacts) {
				if (!c?.name?.formatted_name)
					throw new ValidationError('Contact formatted_name required')
			}
			break
		}
		case 'interactive': {
			if (msg.interactive.type === 'list') {
				const sections = msg.interactive.action.sections
				if (!sections.length)
					throw new ValidationError('List requires sections')
				if (sections.length > 10) throw new ValidationError('Max 10 sections')
				const totalRows = sections.reduce((n, s) => n + s.rows.length, 0)
				if (totalRows === 0)
					throw new ValidationError('At least one row required')
				if (totalRows > 100)
					throw new ValidationError('Max 100 rows across sections')
			} else if (msg.interactive.type === 'button') {
				const buttons = msg.interactive.action.buttons
				if (!buttons.length)
					throw new ValidationError('At least one button required')
				if (buttons.length > 3) throw new ValidationError('Max 3 buttons')
			} else if (msg.interactive.type === 'location_request_message') {
				if (
					!msg.interactive.body?.text ||
					typeof msg.interactive.body.text !== 'string' ||
					msg.interactive.body.text.trim() === ''
				) {
					throw new ValidationError('Location request requires body text')
				}
			}
			break
		}
		case 'template': {
			// Basic structural validation; we intentionally avoid over-enforcing to prevent drift
			if (!msg.template?.name || typeof msg.template.name !== 'string') {
				throw new ValidationError('Template name required')
			}
			// WhatsApp typically requires lowercase + underscores; warn via validation if glaring
			if (!/^[a-z0-9_.]{1,512}$/.test(msg.template.name)) {
				throw new ValidationError('Template name must be lowercase (a-z0-9_.)')
			}
			const lang = msg.template.language?.code
			if (!lang || typeof lang !== 'string') {
				throw new ValidationError('Template language.code required')
			}
			if (!/^[a-z]{2}_[A-Z]{2}$/.test(lang)) {
				throw new ValidationError(
					'Template language code should look like en_US',
				)
			}
			if (msg.template.components) {
				let headerCount = 0
				let bodyCount = 0
				for (const c of msg.template.components) {
					switch (c.type) {
						case 'header':
							headerCount++
							if (headerCount > 1)
								throw new ValidationError('At most one header component')
							if (c.parameters && c.parameters.length > 1) {
								// header usually single param (media or text)
								throw new ValidationError(
									'Header supports at most one parameter',
								)
							}
							if (c.parameters)
								validateTemplateParameters(c.parameters, 'header')
							break
						case 'body':
							bodyCount++
							if (bodyCount > 1)
								throw new ValidationError('At most one body component')
							if (c.parameters) {
								if (c.parameters.length > 30)
									throw new ValidationError(
										'Body parameters exceed 30 (defensive cap)',
									)
								validateTemplateParameters(c.parameters, 'body')
							}
							break
						case 'button': {
							if (c.index && !/^([0-2])$/.test(c.index)) {
								throw new ValidationError(
									'Button index must be "0", "1" or "2"',
								)
							}
							if (
								c.sub_type === 'url' &&
								c.parameters &&
								c.parameters.length > 1
							) {
								throw new ValidationError(
									'URL button supports at most one parameter',
								)
							}
							if (c.parameters)
								validateTemplateParameters(c.parameters, 'button')
							break
						}
						default:
							throw new ValidationError('Unsupported template component type')
					}
				}
			}
			break
		}
		default:
			// future types
			break
	}
}

interface BasicTemplateComponentParam {
	type: string
}
type SupportedTemplateParam =
	| { type: 'text'; text: string }
	| { type: 'image'; image: { id: string } }
	| { type: 'document'; document: { id: string } }
	| { type: 'video'; video: { id: string } }

function isSupportedTemplateParam(
	p: BasicTemplateComponentParam,
): p is SupportedTemplateParam {
	return (
		p.type === 'text' ||
		p.type === 'image' ||
		p.type === 'document' ||
		p.type === 'video'
	)
}

function validateTemplateParameters(params: unknown[], context: string) {
	for (const raw of params) {
		if (!raw || typeof raw !== 'object') {
			throw new ValidationError(`Invalid template parameter in ${context}`)
		}
		const p = raw as BasicTemplateComponentParam
		if (!isSupportedTemplateParam(p)) {
			throw new ValidationError('Unsupported template parameter type')
		}
		switch (p.type) {
			case 'text': {
				if (typeof p.text !== 'string' || p.text.length === 0) {
					throw new ValidationError(
						'Template text parameter requires non-empty text',
					)
				}
				if (p.text.length > 1024) {
					throw new ValidationError('Template text parameter too long')
				}
				break
			}
			case 'image':
				if (!p.image?.id)
					throw new ValidationError('Template image parameter requires id')
				break
			case 'document':
				if (!p.document?.id)
					throw new ValidationError('Template document parameter requires id')
				break
			case 'video':
				if (!p.video?.id)
					throw new ValidationError('Template video parameter requires id')
				break
		}
	}
}

// ----------------------------------
// Helpers for media id/link validation
// ----------------------------------
interface MediaLike {
	id?: string
	link?: string
	caption?: string
	filename?: string
}

function validateIdOrLink(
	label: 'image' | 'document' | 'audio' | 'video' | 'sticker',
	media: MediaLike | undefined,
	opts: { allowCaption: boolean },
): void {
	if (!media || typeof media !== 'object') {
		throw new ValidationError(`${label} object missing`)
	}
	const hasId = typeof media.id === 'string' && media.id.length > 0
	const hasLink = typeof media.link === 'string' && media.link.length > 0
	if (hasId && hasLink) {
		throw new ValidationError(`${label} must not include both id and link`)
	}
	if (!hasId && !hasLink) {
		throw new ValidationError(`${label} requires either id or link`)
	}
	if (hasLink) {
		// Basic sanity for URL (WhatsApp requires http/https)
		if (!/^https?:\/\//i.test(media.link!)) {
			throw new ValidationError(`${label} link must be http(s) URL`)
		}
	}
	if (!opts.allowCaption && 'caption' in media && media.caption != null) {
		throw new ValidationError(`${label} does not support caption`)
	}
}
