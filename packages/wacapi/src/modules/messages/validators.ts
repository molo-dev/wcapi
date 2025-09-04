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
			if (!msg.image.id) throw new ValidationError('Image id required')
			break
		}
		case 'document': {
			if (!msg.document.id) throw new ValidationError('Document id required')
			break
		}
		case 'audio': {
			// Only supports id reference for now
			// (URL / uploaded handle variants can be added later)
			// Cloud API requires either id, link; we restrict to id for stronger typing.
			// Additional fields (voice:true) omitted for now.
			// Future: allow base64 voice notes? Keep minimal for now.
			// Validation: ensure id present
			// @ts-expect-error narrowing: we know shape
			if (!msg.audio?.id) throw new ValidationError('Audio id required')
			break
		}
		case 'video': {
			// @ts-expect-error
			if (!msg.video?.id) throw new ValidationError('Video id required')
			break
		}
		case 'sticker': {
			// @ts-expect-error
			if (!msg.sticker?.id) throw new ValidationError('Sticker id required')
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
							throw new ValidationError(
								`Unsupported template component type: ${(c as any).type}`,
							)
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

function validateTemplateParameters(params: any[], context: string) {
	for (const p of params) {
		if (!p || typeof p !== 'object')
			throw new ValidationError(`Invalid template parameter in ${context}`)
		switch (p.type) {
			case 'text':
				if (typeof p.text !== 'string' || !p.text)
					throw new ValidationError(
						'Template text parameter requires non-empty text',
					)
				if (p.text.length > 1024)
					throw new ValidationError('Template text parameter too long')
				break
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
			default:
				throw new ValidationError(
					`Unsupported template parameter type: ${p.type}`,
				)
		}
	}
}
