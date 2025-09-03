import { expect, test } from 'bun:test'
import {
	assertPhoneNumber,
	assertSendTextParams,
	ValidationError,
	validateOutboundMediaPayload,
	validateOutboundTextPayload,
} from '../src'

test('assertPhoneNumber throws on bad input', () => {
	expect(() => assertPhoneNumber('abc')).toThrow(ValidationError)
})

test('assertSendTextParams throws on bad object', () => {
	// Force a structurally invalid object through type assertion without using any
	const invalid = { to: '+123', noBody: true } as unknown as {
		to: string
		body: string
	}
	expect(() => assertSendTextParams(invalid)).toThrow(ValidationError)
})

test('validateOutboundTextPayload throws on malformed', () => {
	expect(() => validateOutboundTextPayload({})).toThrow(ValidationError)
})

test('validateOutboundMediaPayload throws on wrong type', () => {
	expect(() =>
		validateOutboundMediaPayload({
			messaging_product: 'whatsapp',
			to: '+1234567',
			type: 'video',
		}),
	).toThrow(ValidationError)
})

test('validateOutboundMediaPayload throws on missing image id', () => {
	expect(() =>
		validateOutboundMediaPayload({
			messaging_product: 'whatsapp',
			to: '+1234567',
			type: 'image',
			image: {},
		}),
	).toThrow(ValidationError)
})
