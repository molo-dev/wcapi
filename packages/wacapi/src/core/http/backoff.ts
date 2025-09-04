// Backoff & delay utilities extracted from client.ts

export function delay(ms: number): Promise<void> {
	return new Promise((res) => setTimeout(res, ms))
}

export function computeBackoff(
	attempt: number,
	baseDelayMs: number,
	maxDelayMs: number,
): number {
	const expo = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1))
	return Math.floor(Math.random() * expo)
}
