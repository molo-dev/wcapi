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
	kind: 'text' | 'image' | 'document' | 'ilist' | 'ibuttons'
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
	const [docUrl, setDocUrl] = useState(
		'https://raw.githubusercontent.com/git/git/master/README.md',
	)
	const [sending, setSending] = useState(false)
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
			})
			logOutbound({ kind: 'image', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'image',
				payload: { to, imageUrl },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [to, imageUrl, logOutbound])

	const handleSendDocument = useCallback(async () => {
		setSending(true)
		try {
			const result = await postJson('/api/send/document', {
				to,
				url: docUrl,
				caption: 'Document demo',
				filename: 'readme.txt',
			})
			logOutbound({ kind: 'document', payload: result })
		} catch (e) {
			logOutbound({
				kind: 'document',
				payload: { to, docUrl },
				error: String(e),
			})
		} finally {
			setSending(false)
		}
	}, [to, docUrl, logOutbound])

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
							<button
								disabled={disabled || sending}
								onClick={handleSendImage}
								className="inline-flex items-center gap-2 rounded bg-brand-600 hover:bg-brand-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								Upload & Send Image
							</button>
						</section>
						<section>
							<h2 className="font-semibold mb-2">Send Document</h2>
							<input
								className="w-full rounded bg-slate-800 border border-slate-700 px-3 py-2 text-sm mb-2"
								value={docUrl}
								onChange={(e) => setDocUrl(e.target.value)}
							/>
							<button
								disabled={disabled || sending}
								onClick={handleSendDocument}
								className="inline-flex items-center gap-2 rounded bg-brand-600 hover:bg-brand-500 disabled:opacity-40 px-4 py-2 text-sm font-medium transition-colors"
							>
								Upload & Send Document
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
								Supports interactive, location, reaction, contacts, status,
								text, image, document events.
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
