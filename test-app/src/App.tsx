import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { parseWebhookPayload, type WebhookEvent } from 'wacapi'

// This demo expects the access token & phone number id to be available via window.__ENV__ (in real app inject securely)
declare global {
	interface Window {
		__ENV__?: Record<string, string | undefined>
	}
}

interface OutboundLogEntry {
	id: string
	kind:
		| 'text'
		| 'image'
		| 'document'
		| 'audio'
		| 'video'
		| 'sticker'
		| 'reaction'
		| 'location'
		| 'contacts'
		| 'template'
		| 'typing'
		| 'mark-read'
		| 'ilist'
		| 'ibuttons'
		| 'location-request'
	payload: unknown
	ts: number
	error?: string
}
interface InboundLogEntry {
	id: string
	event: WebhookEvent
	raw: unknown
	ts: number
}

// The browser no longer initializes a WhatsApp client directly; all outbound calls go through the local server proxy.
const initialPhoneNumberId =
	import.meta.env.VITE_WHATSAPP_PHONE_NUMBER_ID || 'server-managed'
const serverBase = (import.meta.env.VITE_DEMO_SERVER_URL || '').replace(
	/\/$/,
	'',
)
const envKey = import.meta.env.VITE_DEMO_ENV_KEY as string | undefined

function useAutoScroll<T>(deps: T[]) {
	const ref = useRef<HTMLDivElement | null>(null)
	useEffect(() => {
		if (ref.current) {
			ref.current.scrollTop = ref.current.scrollHeight
		}
	}, deps) // eslint-disable-line react-hooks/exhaustive-deps
	return ref
}

function App() {
	const [to, setTo] = useState('')
	const [runtimePhoneNumberId, setRuntimePhoneNumberId] =
		useState(initialPhoneNumberId)
	const [textBody, setTextBody] = useState('Hello from wacapi demo!')
	const [imageUrl, setImageUrl] = useState(
		'https://via.placeholder.com/400/09f/fff.png',
	)
	const [imageUseLink, setImageUseLink] = useState(true)
	const [docUrl, setDocUrl] = useState(
		'https://raw.githubusercontent.com/git/git/master/README.md',
	)
	const [docUseLink, setDocUseLink] = useState(true)
	const [audioUrl, setAudioUrl] = useState(
		'https://www.soundjay.com/misc/sounds/bell-ringing-05.wav',
	)
	const [audioUseLink, setAudioUseLink] = useState(true)
	const [videoUrl, setVideoUrl] = useState(
		'https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_1mb.mp4',
	)
	const [videoUseLink, setVideoUseLink] = useState(true)
	const [stickerUrl, setStickerUrl] = useState(
		'https://via.placeholder.com/512x512.webp',
	)
	const [stickerUseLink, setStickerUseLink] = useState(true)
	const [sending, setSending] = useState(false)

	// Reaction state
	const [reactionMessageId, setReactionMessageId] = useState('')
	const [reactionEmoji, setReactionEmoji] = useState('👍')

	// Location state
	const [locationName, setLocationName] = useState('Sample Location')
	const [locationAddress, setLocationAddress] = useState('123 Main St, City')
	const [latitude, setLatitude] = useState('-26.2041')
	const [longitude, setLongitude] = useState('28.0473')

	// Location request state
	const [locationRequestBodyText, setLocationRequestBodyText] = useState(
		'Please share your location',
	)

	// Contacts state
	const [contactsRaw, setContactsRaw] = useState(
		'John Doe:+15551234567\nJane Smith:+15559876543',
	)

	// Template state
	const [templateName, setTemplateName] = useState('hello_world')
	const [templateLanguage, setTemplateLanguage] = useState('en_US')
	const [templateParams, setTemplateParams] = useState('param1\nparam2')

	// Typing & Read state
	const [typingMessageId, setTypingMessageId] = useState('')
	const [markReadMessageId, setMarkReadMessageId] = useState('')

	// Interactive list state
	const [ilistBody, setIListBody] = useState('Choose an option:')
	const [ilistButtonText, setIListButtonText] = useState('Open')
	const [ilistRowsRaw, setIListRowsRaw] = useState(
		'row1:First item\nrow2:Second item',
	)
	const [ilistFooter, setIListFooter] = useState('List footer (optional)')
	// Interactive buttons state
	const [ibuttonsBody, setIButtonsBody] = useState('Continue?')
	const [ibuttonsRaw, setIButtonsRaw] = useState('yes:Yes\nno:No')
	const [ibuttonsFooter, setIButtonsFooter] = useState(
		'Buttons footer (optional)',
	)
	const [outbound, setOutbound] = useState<OutboundLogEntry[]>([])
	const [inbound, setInbound] = useState<InboundLogEntry[]>([])
	const [rawWebhookJson, setRawWebhookJson] = useState('')

	const outboundRef = useAutoScroll([outbound.length])
	const inboundRef = useAutoScroll([inbound.length])

	const disabled = !to

	const logOutbound = useCallback(
		(entry: Omit<OutboundLogEntry, 'id' | 'ts'>) => {
			setOutbound((prev) => [
				...prev,
				{ id: crypto.randomUUID(), ts: Date.now(), ...entry },
			])
		},
		[],
	)

	const postJson = async (path: string, body: unknown) => {
		const url = serverBase ? `${serverBase}${path}` : path
		const res = await fetch(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body),
		})
		if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
		return res.json()
	}

	const handleSendText = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/text', { to, body: textBody })
			logOutbound({ kind: 'text', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'text',
				payload: { to, body: textBody },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [to, textBody, logOutbound])

	const handleSendImage = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/image', {
				to,
				url: imageUrl,
				caption: 'Image demo',
				useLink: imageUseLink || undefined,
			})
			logOutbound({ kind: 'image', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'image',
				payload: { to, imageUrl, imageUseLink },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [to, imageUrl, imageUseLink, logOutbound])

	const handleSendDocument = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/document', {
				to,
				url: docUrl,
				caption: 'Document demo',
				filename: 'readme.txt',
				useLink: docUseLink || undefined,
			})
			logOutbound({ kind: 'document', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'document',
				payload: { to, docUrl, docUseLink },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [to, docUrl, docUseLink, logOutbound])

	const handleSendAudio = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/audio', {
				to,
				url: audioUrl,
				useLink: audioUseLink || undefined,
			})
			logOutbound({ kind: 'audio', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'audio',
				payload: { to, audioUrl, audioUseLink },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [to, audioUrl, audioUseLink, logOutbound])

	const handleSendVideo = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/video', {
				to,
				url: videoUrl,
				caption: 'Video demo',
				useLink: videoUseLink || undefined,
			})
			logOutbound({ kind: 'video', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'video',
				payload: { to, videoUrl, videoUseLink },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [to, videoUrl, videoUseLink, logOutbound])

	const handleSendSticker = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/sticker', {
				to,
				url: stickerUrl,
				useLink: stickerUseLink || undefined,
			})
			logOutbound({ kind: 'sticker', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'sticker',
				payload: { to, stickerUrl, stickerUseLink },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [to, stickerUrl, stickerUseLink, logOutbound])

	const handleSendReaction = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/reaction', {
				to,
				messageId: reactionMessageId,
				emoji: reactionEmoji,
			})
			logOutbound({ kind: 'reaction', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'reaction',
				payload: { to, reactionMessageId, reactionEmoji },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [to, reactionMessageId, reactionEmoji, logOutbound])

	const handleSendLocation = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/location', {
				to,
				latitude: Number(latitude),
				longitude: Number(longitude),
				name: locationName,
				address: locationAddress,
			})
			logOutbound({ kind: 'location', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'location',
				payload: { to, latitude, longitude, locationName, locationAddress },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [to, latitude, longitude, locationName, locationAddress, logOutbound])

	const parseContactsLines = (text: string) =>
		text
			.split(/\r?\n/)
			.map((l) => l.trim())
			.filter(Boolean)
			.map((line) => {
				const [name, ...rest] = line.split(':')
				const phone = rest.join(':').trim()
				return {
					name: { formatted_name: name.trim() },
					phones: phone ? [{ phone: phone, type: 'CELL' }] : [],
				}
			})

	const handleSendContacts = useCallback(async () => {
		setSending(true)
		try {
			const contacts = parseContactsLines(contactsRaw)
			const result = await postJson('/api/send/contacts', { to, contacts })
			logOutbound({ kind: 'contacts', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'contacts',
				payload: { to, contactsRaw },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [to, contactsRaw, logOutbound])

	const handleSendTemplate = useCallback(async () => {
		setSending(true)
		try {
			const bodyParams = templateParams
				.split(/\r?\n/)
				.map((l) => l.trim())
				.filter(Boolean)
			const result = await postJson('/api/send/template', {
				to,
				name: templateName,
				language: templateLanguage,
				bodyParams: bodyParams.length ? bodyParams : undefined,
			})
			logOutbound({ kind: 'template', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'template',
				payload: { to, templateName, templateLanguage, templateParams },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [to, templateName, templateLanguage, templateParams, logOutbound])

	const handleSendTyping = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/typing', {
				messageId: typingMessageId,
				markRead: true,
			})
			logOutbound({ kind: 'typing', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'typing',
				payload: { typingMessageId },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [typingMessageId, logOutbound])

	const handleMarkRead = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/mark-read', {
				messageId: markReadMessageId,
			})
			logOutbound({ kind: 'mark-read', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'mark-read',
				payload: { markReadMessageId },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [markReadMessageId, logOutbound])

	const handleSendLocationRequest = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/location-request', {
				to,
				bodyText: locationRequestBodyText,
			})
			logOutbound({ kind: 'location-request', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'location-request',
				payload: { to, bodyText: locationRequestBodyText },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [to, locationRequestBodyText, logOutbound])

	const parseKeyValueLines = (text: string) =>
		text
			.split(/\r?\n/)
			.map((l) => l.trim())
			.filter(Boolean)
			.map((line) => {
				const [id, ...rest] = line.split(':')
				return { id: id.trim(), title: rest.join(':').trim() || id.trim() }
			})

	// Derived parsed interactive data & validity
	const ilistParsedRows = useMemo(
		() => parseKeyValueLines(ilistRowsRaw),
		[ilistRowsRaw],
	)
	const ilistInvalid = ilistParsedRows.length === 0
	const canSendIList = !!to && !sending && !ilistInvalid

	const ibuttonsParsed = useMemo(
		() => parseKeyValueLines(ibuttonsRaw),
		[ibuttonsRaw],
	)
	const ibuttonsTooMany = ibuttonsParsed.length > 3
	const ibuttonsInvalid = ibuttonsParsed.length === 0 || ibuttonsTooMany
	const canSendIButtons = !!to && !sending && !ibuttonsInvalid

	const handleSendInteractiveList = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/interactive/list', {
				to,
				body: ilistBody,
				buttonText: ilistButtonText,
				rows: ilistParsedRows,
				footerText: ilistFooter || undefined,
			})
			logOutbound({ kind: 'ilist', payload: result })
		} catch (e) {
			logOutbound({ kind: 'ilist', payload: { to }, error: String(e) })
		} finally {
			setSending(false)
		}
	}, [
		to,
		ilistBody,
		ilistButtonText,
		ilistParsedRows,
		ilistFooter,
		logOutbound,
	])

	const handleSendInteractiveButtons = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/interactive/buttons', {
				to,
				body: ibuttonsBody,
				buttons: ibuttonsParsed,
				footerText: ibuttonsFooter || undefined,
			})
			logOutbound({ kind: 'ibuttons', payload: result })
		} catch (e) {
			logOutbound({ kind: 'ibuttons', payload: { to }, error: String(e) })
		} finally {
			setSending(false)
		}
	}, [to, ibuttonsBody, ibuttonsParsed, ibuttonsFooter, logOutbound])

	const handleSimulateWebhook = useCallback(() => {
		try {
			const parsed = JSON.parse(rawWebhookJson)
			const events = parseWebhookPayload(parsed)
			setInbound((prev) => [
				...prev,
				...events.map((ev) => ({
					id: crypto.randomUUID(),
					event: ev,
					raw: parsed,
					ts: Date.now(),
				})),
			])
			setRawWebhookJson('')
		} catch {
			alert('Invalid JSON')
		}
	}, [rawWebhookJson])

	// Establish SSE connection once & fetch runtime env
	useEffect(() => {
		// Fetch runtime env (non-secret) from server
		fetch(serverBase ? `${serverBase}/env` : '/env', {
			headers: envKey ? { 'x-env-key': envKey } : undefined,
		})
			.then((r) => (r.ok ? r.json() : null))
			.then((data) => {
				if (data?.phoneNumberId) setRuntimePhoneNumberId(data.phoneNumberId)
			})
			.catch(() => {})

		const es = new EventSource(serverBase ? `${serverBase}/events` : '/events')
		es.onmessage = (msg) => {
			try {
				const parsed = JSON.parse(msg.data)
				if (parsed?.event) {
					setInbound((prev) => [
						...prev,
						{
							id: crypto.randomUUID(),
							event: parsed.event as WebhookEvent,
							raw: parsed,
							ts: parsed.ts || Date.now(),
						},
					])
				}
			} catch {
				/* ignore */
			}
		}
		es.onerror = () => {
			// allow browser to auto-reconnect
		}
		return () => es.close()
	}, [])

	const summary = useMemo(
		() => ({ outbound: outbound.length, inbound: inbound.length }),
		[outbound.length, inbound.length],
	)

	return (
		<div className="h-full flex flex-col">
			<header className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60 backdrop-blur">
				<h1 className="text-xl font-semibold tracking-tight">
					wacapi Demo Console
				</h1>
				<div className="text-xs text-slate-400 space-x-4">
					<span>Outbound: {summary.outbound}</span>
					<span>Inbound: {summary.inbound}</span>
					<span>Proxy Mode</span>
				</div>
			</header>
			<div className="flex flex-1 overflow-hidden">
				{/* Left Pane: Send */}
				<div className="w-1/2 flex flex-col border-r border-slate-800">
					<div className="p-4 space-y-6 overflow-y-auto scrollbar-thin">
						<section>
							<h2 className="font-semibold mb-2">Configuration</h2>
							<div className="grid grid-cols-1 gap-3">
								<label className="text-sm space-y-1">
									<span className="text-slate-300">Recipient (E.164)</span>
									<input
										className="w-full rounded bg-slate-800 border border-slate-700 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
										value={to}
										onChange={(e) => setTo(e.target.value)}
										placeholder="+15551234567"
									/>
								</label>
							</div>
							<p className="text-xs text-slate-500 mt-2">
								Using phone number id:{' '}
								<code>{runtimePhoneNumberId || 'N/A'}</code>
							</p>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Send Text</h2>
							<textarea
								className="w-full h-24 rounded bg-slate-800 border border-slate-700 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
								value={textBody}
								onChange={(e) => setTextBody(e.target.value)}
							/>
							<button
								disabled={disabled || sending}
								onClick={handleSendText}
								className="mt-2 inline-flex items-center gap-2 rounded bg-brand-600 hover:bg-brand-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								Send Text
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Send Image</h2>
							<input
								className="w-full rounded bg-slate-800 border border-slate-700 px-3 py-2 text-sm mb-2"
								value={imageUrl}
								onChange={(e) => setImageUrl(e.target.value)}
							/>
							<label className="flex items-center gap-2 text-xs text-slate-400 mb-2">
								<input
									type="checkbox"
									checked={imageUseLink}
									onChange={(e) => setImageUseLink(e.target.checked)}
								/>
								<span>Send by direct link (skip upload)</span>
							</label>
							<button
								disabled={disabled || sending}
								onClick={handleSendImage}
								className="inline-flex items-center gap-2 rounded bg-brand-600 hover:bg-brand-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								{imageUseLink ? 'Send Image (link)' : 'Upload & Send Image'}
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Send Document</h2>
							<input
								className="w-full rounded bg-slate-800 border border-slate-700 px-3 py-2 text-sm mb-2"
								value={docUrl}
								onChange={(e) => setDocUrl(e.target.value)}
							/>
							<label className="flex items-center gap-2 text-xs text-slate-400 mb-2">
								<input
									type="checkbox"
									checked={docUseLink}
									onChange={(e) => setDocUseLink(e.target.checked)}
								/>
								<span>Send by direct link (skip upload)</span>
							</label>
							<button
								disabled={disabled || sending}
								onClick={handleSendDocument}
								className="inline-flex items-center gap-2 rounded bg-brand-600 hover:bg-brand-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								{docUseLink ? 'Send Document (link)' : 'Upload & Send Document'}
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Send Audio</h2>
							<input
								className="w-full rounded bg-slate-800 border border-slate-700 px-3 py-2 text-sm mb-2"
								value={audioUrl}
								onChange={(e) => setAudioUrl(e.target.value)}
								placeholder="Audio URL"
							/>
							<label className="flex items-center gap-2 text-xs text-slate-400 mb-2">
								<input
									type="checkbox"
									checked={audioUseLink}
									onChange={(e) => setAudioUseLink(e.target.checked)}
								/>
								<span>Send by direct link (skip upload)</span>
							</label>
							<button
								disabled={disabled || sending}
								onClick={handleSendAudio}
								className="inline-flex items-center gap-2 rounded bg-brand-600 hover:bg-brand-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								{audioUseLink ? 'Send Audio (link)' : 'Upload & Send Audio'}
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Send Video</h2>
							<input
								className="w-full rounded bg-slate-800 border border-slate-700 px-3 py-2 text-sm mb-2"
								value={videoUrl}
								onChange={(e) => setVideoUrl(e.target.value)}
								placeholder="Video URL"
							/>
							<label className="flex items-center gap-2 text-xs text-slate-400 mb-2">
								<input
									type="checkbox"
									checked={videoUseLink}
									onChange={(e) => setVideoUseLink(e.target.checked)}
								/>
								<span>Send by direct link (skip upload)</span>
							</label>
							<button
								disabled={disabled || sending}
								onClick={handleSendVideo}
								className="inline-flex items-center gap-2 rounded bg-brand-600 hover:bg-brand-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								{videoUseLink ? 'Send Video (link)' : 'Upload & Send Video'}
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Send Sticker</h2>
							<input
								className="w-full rounded bg-slate-800 border border-slate-700 px-3 py-2 text-sm mb-2"
								value={stickerUrl}
								onChange={(e) => setStickerUrl(e.target.value)}
								placeholder="Sticker URL (WebP format)"
							/>
							<label className="flex items-center gap-2 text-xs text-slate-400 mb-2">
								<input
									type="checkbox"
									checked={stickerUseLink}
									onChange={(e) => setStickerUseLink(e.target.checked)}
								/>
								<span>Send by direct link (skip upload)</span>
							</label>
							<button
								disabled={disabled || sending}
								onClick={handleSendSticker}
								className="inline-flex items-center gap-2 rounded bg-brand-600 hover:bg-brand-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								{stickerUseLink
									? 'Send Sticker (link)'
									: 'Upload & Send Sticker'}
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Send Reaction</h2>
							<div className="grid grid-cols-2 gap-2 mb-2">
								<input
									className="rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs"
									value={reactionMessageId}
									onChange={(e) => setReactionMessageId(e.target.value)}
									placeholder="Message ID to react to"
								/>
								<input
									className="rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs"
									value={reactionEmoji}
									onChange={(e) => setReactionEmoji(e.target.value)}
									placeholder="Emoji"
								/>
							</div>
							<button
								disabled={disabled || sending || !reactionMessageId}
								onClick={handleSendReaction}
								className="inline-flex items-center gap-2 rounded bg-brand-600 hover:bg-brand-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								Send Reaction
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Send Location</h2>
							<div className="grid grid-cols-2 gap-2 mb-2">
								<input
									className="rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs"
									value={latitude}
									onChange={(e) => setLatitude(e.target.value)}
									placeholder="Latitude"
								/>
								<input
									className="rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs"
									value={longitude}
									onChange={(e) => setLongitude(e.target.value)}
									placeholder="Longitude"
								/>
							</div>
							<div className="grid grid-cols-2 gap-2 mb-2">
								<input
									className="rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs"
									value={locationName}
									onChange={(e) => setLocationName(e.target.value)}
									placeholder="Location name"
								/>
								<input
									className="rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs"
									value={locationAddress}
									onChange={(e) => setLocationAddress(e.target.value)}
									placeholder="Address"
								/>
							</div>
							<button
								disabled={disabled || sending}
								onClick={handleSendLocation}
								className="inline-flex items-center gap-2 rounded bg-purple-600 hover:bg-purple-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								Send Location
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Send Contacts</h2>
							<textarea
								className="w-full h-20 rounded bg-slate-800 border border-slate-700 px-3 py-2 text-xs mb-2"
								value={contactsRaw}
								onChange={(e) => setContactsRaw(e.target.value)}
								placeholder="Name:Phone (one per line)"
							/>
							<p className="text-[11px] text-slate-500 mb-1">
								Format: Name:Phone (one per line)
							</p>
							<button
								disabled={disabled || sending}
								onClick={handleSendContacts}
								className="inline-flex items-center gap-2 rounded bg-purple-600 hover:bg-purple-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								Send Contacts
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Send Template</h2>
							<div className="grid grid-cols-2 gap-2 mb-2">
								<input
									className="rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs"
									value={templateName}
									onChange={(e) => setTemplateName(e.target.value)}
									placeholder="Template name"
								/>
								<input
									className="rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs"
									value={templateLanguage}
									onChange={(e) => setTemplateLanguage(e.target.value)}
									placeholder="Language code (e.g., en_US)"
								/>
							</div>
							<textarea
								className="w-full h-16 rounded bg-slate-800 border border-slate-700 px-3 py-2 text-xs mb-2"
								value={templateParams}
								onChange={(e) => setTemplateParams(e.target.value)}
								placeholder="Parameters (one per line)"
							/>
							<p className="text-[11px] text-slate-500 mb-1">
								Parameters for template variables (one per line)
							</p>
							<button
								disabled={disabled || sending}
								onClick={handleSendTemplate}
								className="inline-flex items-center gap-2 rounded bg-green-600 hover:bg-green-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								Send Template
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Typing Indicator</h2>
							<input
								className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs mb-2"
								value={typingMessageId}
								onChange={(e) => setTypingMessageId(e.target.value)}
								placeholder="Message ID to mark as typing"
							/>
							<button
								disabled={sending || !typingMessageId}
								onClick={handleSendTyping}
								className="inline-flex items-center gap-2 rounded bg-yellow-600 hover:bg-yellow-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								Send Typing & Mark Read
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Mark as Read</h2>
							<input
								className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs mb-2"
								value={markReadMessageId}
								onChange={(e) => setMarkReadMessageId(e.target.value)}
								placeholder="Message ID to mark as read"
							/>
							<button
								disabled={sending || !markReadMessageId}
								onClick={handleMarkRead}
								className="inline-flex items-center gap-2 rounded bg-yellow-600 hover:bg-yellow-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								Mark as Read
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Interactive List</h2>
							<textarea
								className="w-full h-20 rounded bg-slate-800 border border-slate-700 px-3 py-2 text-xs mb-2"
								value={ilistRowsRaw}
								onChange={(e) => setIListRowsRaw(e.target.value)}
							/>
							<div className="grid grid-cols-2 gap-2 mb-2">
								<input
									className="rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs"
									value={ilistBody}
									onChange={(e) => setIListBody(e.target.value)}
									placeholder="Body text"
								/>
								<input
									className="rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs"
									value={ilistButtonText}
									onChange={(e) => setIListButtonText(e.target.value)}
									placeholder="List button text"
								/>
							</div>
							<input
								className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs mb-2"
								value={ilistFooter}
								onChange={(e) => setIListFooter(e.target.value)}
								placeholder="Footer (optional)"
							/>
							<p className="text-[11px] text-slate-500 mb-1">
								Rows format: id:Title (one per line)
							</p>
							{!to && (
								<p className="text-[10px] text-amber-500 mb-1">
									Enter a recipient to enable.
								</p>
							)}
							{ilistInvalid && to && (
								<p className="text-[10px] text-amber-500 mb-1">
									Provide at least one row.
								</p>
							)}
							<button
								disabled={!canSendIList}
								onClick={handleSendInteractiveList}
								className="inline-flex items-center gap-2 rounded bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 px-4 py-2 text-xs font-medium transition-colors"
							>
								Send Interactive List
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Interactive Buttons</h2>
							<textarea
								className="w-full h-20 rounded bg-slate-800 border border-slate-700 px-3 py-2 text-xs mb-2"
								value={ibuttonsRaw}
								onChange={(e) => setIButtonsRaw(e.target.value)}
							/>
							<input
								className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs mb-2"
								value={ibuttonsBody}
								onChange={(e) => setIButtonsBody(e.target.value)}
								placeholder="Body text"
							/>
							<input
								className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs mb-2"
								value={ibuttonsFooter}
								onChange={(e) => setIButtonsFooter(e.target.value)}
								placeholder="Footer (optional)"
							/>
							<p className="text-[11px] text-slate-500 mb-1">
								Buttons format: id:Title (max 3 lines)
							</p>
							{!to && (
								<p className="text-[10px] text-amber-500 mb-1">
									Enter a recipient to enable.
								</p>
							)}
							{ibuttonsInvalid && to && (
								<p className="text-[10px] text-amber-500 mb-1">
									Provide 1-3 buttons.
								</p>
							)}
							{ibuttonsTooMany && (
								<p className="text-[10px] text-rose-500 mb-1">
									WhatsApp allows max 3 buttons.
								</p>
							)}
							<button
								disabled={!canSendIButtons}
								onClick={handleSendInteractiveButtons}
								className="inline-flex items-center gap-2 rounded bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 px-4 py-2 text-xs font-medium transition-colors"
							>
								Send Reply Buttons
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Request Location</h2>
							<input
								className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs mb-2"
								value={locationRequestBodyText}
								onChange={(e) => setLocationRequestBodyText(e.target.value)}
								placeholder="Body text (e.g., 'Please share your location')"
							/>
							{!to && (
								<p className="text-[10px] text-amber-500 mb-1">
									Enter a recipient to enable.
								</p>
							)}
							<button
								disabled={
									disabled || sending || !to || !locationRequestBodyText.trim()
								}
								onClick={handleSendLocationRequest}
								className="inline-flex items-center gap-2 rounded bg-purple-600 hover:bg-purple-500 disabled:opacity-40 px-4 py-2 text-xs font-medium transition-colors"
							>
								Request Location
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Simulate Incoming Webhook</h2>
							<textarea
								placeholder="Paste raw webhook JSON here"
								className="w-full h-40 rounded bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
								value={rawWebhookJson}
								onChange={(e) => setRawWebhookJson(e.target.value)}
							/>
							<div className="flex gap-2">
								<button
									onClick={handleSimulateWebhook}
									disabled={!rawWebhookJson.trim()}
									className="rounded bg-slate-700 hover:bg-slate-600 px-3 py-2 text-xs font-semibold tracking-wide"
								>
									Parse & Append
								</button>
								<button
									onClick={() => setRawWebhookJson('')}
									className="rounded bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs"
								>
									Clear
								</button>
							</div>
							<p className="text-xs text-slate-500 mt-2">
								Supports all message types: text, image, document, audio, video,
								sticker, interactive (buttons/lists), location, reaction,
								contacts, template, status events.
							</p>
						</section>
					</div>
					<div className="border-t border-slate-800 bg-slate-950/50 p-3 text-xs text-slate-500">
						Outbound via server proxy · Phone number id:{' '}
						<code>{runtimePhoneNumberId}</code>
					</div>
				</div>
				{/* Right Pane: Logs */}
				<div className="flex-1 grid grid-rows-2">
					<div className="border-b border-slate-800 flex flex-col">
						<div className="px-4 py-2 flex items-center justify-between bg-slate-950/40">
							<h2 className="font-semibold text-sm">Outbound Log</h2>
							<span className="text-[10px] uppercase tracking-wider text-slate-500">
								{outbound.length} entries
							</span>
						</div>
						<div
							ref={outboundRef}
							className="flex-1 overflow-y-auto p-3 space-y-2 text-xs font-mono bg-slate-950/30 scrollbar-thin"
						>
							{outbound.map((o) => (
								<div
									key={o.id}
									className="rounded border border-slate-700/60 p-2 bg-slate-800/60"
								>
									<div className="flex justify-between mb-1">
										<span className="font-semibold text-brand-300">
											{o.kind}
										</span>
										<span className="text-slate-500">
											{new Date(o.ts).toLocaleTimeString()}
										</span>
									</div>
									{o.error ? (
										<pre className="text-red-400 whitespace-pre-wrap">
											{o.error}
										</pre>
									) : (
										<pre className="whitespace-pre-wrap">
											{JSON.stringify(o.payload, null, 2)}
										</pre>
									)}
								</div>
							))}
							{!outbound.length && (
								<div className="text-slate-600">No outbound messages yet.</div>
							)}
						</div>
					</div>
					<div className="flex flex-col">
						<div className="px-4 py-2 flex items-center justify-between bg-slate-950/40">
							<h2 className="font-semibold text-sm">Inbound Webhook Events</h2>
							<span className="text-[10px] uppercase tracking-wider text-slate-500">
								{inbound.length} events
							</span>
						</div>
						<div
							ref={inboundRef}
							className="flex-1 overflow-y-auto p-3 space-y-2 text-xs font-mono bg-slate-950/30 scrollbar-thin"
						>
							{inbound.map((ev) => (
								<div
									key={ev.id}
									className="rounded border border-slate-700/60 p-2 bg-slate-800/60"
								>
									<div className="flex justify-between mb-1">
										<span className="font-semibold text-emerald-300">
											{ev.event.type}
										</span>
										<span className="text-slate-500">
											{new Date(ev.ts).toLocaleTimeString()}
										</span>
									</div>
									<pre className="whitespace-pre-wrap">
										{JSON.stringify(ev.event, null, 2)}
									</pre>
								</div>
							))}
							{!inbound.length && (
								<div className="text-slate-600">No inbound events parsed.</div>
							)}
						</div>
					</div>
				</div>
			</div>
			<footer className="px-4 py-2 text-center text-[10px] text-slate-500 border-t border-slate-800">
				Demo only – do not expose tokens client-side in production.
			</footer>
		</div>
	)
}

export default App
