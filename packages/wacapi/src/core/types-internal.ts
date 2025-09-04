// Internal shared types between core client and HTTP layer
export interface RetryPolicy {
	maxAttempts: number
	baseDelayMs: number
	maxDelayMs: number
	retryOnStatus?: (status: number) => boolean
	retryOnError?: (err: unknown) => boolean
}

export interface RequestHooksContext {
	method: string
	url: string
	attempt: number
	maxAttempts: number
	status?: number
	error?: unknown
}
export interface RequestLifecycleHooks {
	onRequestStart?(ctx: RequestHooksContext): void
	onRequestSuccess?(ctx: RequestHooksContext): void
	onRequestRetry?(ctx: RequestHooksContext & { nextDelayMs: number }): void
	onRequestError?(ctx: RequestHooksContext): void
}
