export const PROVIDER = 'nengong'
export const MODEL_ID = 'nengong'
export const MODEL_NAME = '能工智人'
export const MODEL_DESCRIPTION = '不调用模型 API：复制完整上下文到网页 AI，再把回复粘回来驱动工具。'

// DSH-side capacity for pressure accounting. A very large window keeps the
// built-in automatic summarizer (which would need another model call) out of
// the way. This is not a claim about any web AI's real context limit.
export const DSH_CONTEXT_WINDOW = 1_000_000

export const API_PREFIX = '/api/nengong'
export const API_STATE = `${API_PREFIX}/state`
export const API_EVENTS = `${API_PREFIX}/events`
export const API_SUBMIT = `${API_PREFIX}/submit`

/** Largest pasted web reply accepted by the bridge, in UTF-16 code units. */
export const MAX_REPLY_CHARS = 4_000_000

export const CLIENT_NS = 'nengong'
