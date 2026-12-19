/**
 * Session-scoped rendezvous between a blocked model request and the paste
 * panel in the browser. Pending input is process-local; committed assistant
 * messages and tool results remain ordinary DSH Session events.
 */

import { createHash, randomUUID } from 'node:crypto'
import { MAX_REPLY_CHARS } from './constants.js'
import { HandError, parseHandResponse } from './protocol.js'
import { buildFullPrompt, buildIncrementalPrompt } from './prompts.js'

export class BridgeError extends Error {
  constructor(message, code = 'BRIDGE_ERROR') {
    super(message)
    this.name = 'BridgeError'
    this.code = code
  }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Deterministic, JSON-safe projection used only to test prefix equality. */
function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue)
  if (value === null || typeof value !== 'object') return value
  const result = {}
  for (const key of Object.keys(value).sort()) {
    if (value[key] !== undefined) result[key] = stableValue(value[key])
  }
  return result
}

function messageIdentity(message) {
  return {
    role: message?.role,
    content: stableValue(message?.content ?? []),
    ...message?.toolCallId === undefined ? {} : { toolCallId: message.toolCallId },
    ...message?.isError === undefined ? {} : { isError: message.isError },
  }
}

export function digestMessages(messages) {
  return createHash('sha256')
    .update(JSON.stringify(messages.map(messageIdentity)))
    .digest('hex')
}

function newId(sequence) {
  return `nengong-${sequence}-${randomUUID().replace(/-/g, '').slice(0, 10)}`
}

function publicError(error) {
  if (error === null || error === undefined) return null
  return {
    code: typeof error.code === 'string' ? error.code : 'INVALID_HAND',
    message: typeof error.message === 'string' ? error.message : String(error),
  }
}

function publicPending(entry) {
  return {
    id: entry.id,
    sessionId: entry.sessionId,
    mode: entry.mode,
    createdAt: entry.createdAt,
    prompt: entry.prompt,
    fullPrompt: entry.fullPrompt,
    stats: entry.stats,
    attempts: entry.attempts,
    error: publicError(entry.error),
  }
}

export class NengongBridge {
  constructor({ now = () => Date.now() } = {}) {
    this.now = now
    this.disposed = false
    this.sequence = 0
    this.pending = new Map()
    this.lastAccepted = new Map()
    this.listeners = new Map()
    this.disposeCallbacks = new Set()
  }

  /** Public state consumed by the Client. */
  snapshot(sessionId) {
    const entry = this.pending.get(String(sessionId))
    return { pending: entry === undefined ? null : publicPending(entry) }
  }

  /**
   * Subscribe to state changes for one Session and return an idempotent
   * unsubscribe function. The initial state is not emitted here.
   */
  subscribe(sessionId, listener) {
    const key = String(sessionId)
    let set = this.listeners.get(key)
    if (set === undefined) {
      set = new Set()
      this.listeners.set(key, set)
    }
    set.add(listener)
    return () => {
      const current = this.listeners.get(key)
      if (current === undefined) return
      current.delete(listener)
      if (current.size === 0) this.listeners.delete(key)
    }
  }

  /** Register a resource (such as an SSE stream) to close on plugin unload. */
  onDispose(callback) {
    this.disposeCallbacks.add(callback)
    return () => { this.disposeCallbacks.delete(callback) }
  }

  notify(sessionId) {
    const key = String(sessionId)
    const set = this.listeners.get(key)
    if (set === undefined) return
    const snapshot = this.snapshot(key)
    for (const listener of [...set]) {
      try {
        listener(snapshot)
      } catch {
        // A dead SSE stream must not block the model request or other streams.
      }
    }
  }

  /**
   * Decide whether the next package can be incremental for this Session and
   * build both the default package and the full fallback package.
   */
  buildPlan(sessionId, messages, tools) {
    const key = String(sessionId)
    const previous = this.lastAccepted.get(key)
    const fullPrompt = buildFullPrompt({ messages, tools })
    let mode = 'full'
    let prompt = fullPrompt
    let suffixCount = messages.length

    if (
      previous !== undefined
      && messages.length >= previous.anchorLength
      && digestMessages(messages.slice(0, previous.anchorLength)) === previous.digest
    ) {
      let suffix = messages.slice(previous.anchorLength)
      // The web conversation already contains its own last assistant reply.
      // DSH stores that reply too, so do not send it back as new input.
      if (suffix[0]?.role === 'assistant') suffix = suffix.slice(1)
      if (suffix.length > 0) {
        mode = 'incremental'
        suffixCount = suffix.length
        prompt = buildIncrementalPrompt({ messages, suffix, allMessages: messages })
      }
    }

    return {
      mode,
      prompt,
      fullPrompt,
      stats: {
        promptChars: prompt.length,
        fullPromptChars: fullPrompt.length,
        messageCount: messages.length,
        suffixMessageCount: suffixCount,
        toolCount: Array.isArray(tools) ? tools.length : 0,
      },
    }
  }

  /**
   * Open one pending request. The returned promise resolves with a parsed
   * web-AI reply after a valid submission (or rejects on abort/dispose).
   */
  open(options) {
    if (this.disposed) throw new BridgeError('能工智人插件正在卸载，不能接收新的模型请求。', 'UNAVAILABLE')
    const sessionId = typeof options.sessionId === 'string' ? options.sessionId : ''
    if (sessionId === '') throw new BridgeError('能工智人的模型请求缺少 Session 标识。', 'INVALID_REQUEST')
    if (this.pending.has(sessionId)) {
      throw new BridgeError('这个会话已经有一份等待粘贴的提示包。请先处理或取消上一步。', 'ALREADY_PENDING')
    }

    const messages = Array.isArray(options.messages) ? options.messages : []
    const tools = Array.isArray(options.tools) ? options.tools : []
    const plan = this.buildPlan(sessionId, messages, tools)
    let resolve
    let reject
    const done = new Promise((res, rej) => {
      resolve = res
      reject = rej
    })
    const entry = {
      id: newId(++this.sequence),
      sessionId,
      createdAt: this.now(),
      mode: plan.mode,
      prompt: plan.prompt,
      fullPrompt: plan.fullPrompt,
      stats: plan.stats,
      attempts: 0,
      error: null,
      tools,
      requestLength: messages.length,
      requestDigest: digestMessages(messages),
      resolve,
      reject,
      done,
    }
    this.pending.set(sessionId, entry)
    this.notify(sessionId)
    return entry
  }

  /**
   * Submit a pasted reply. Invalid protocol/schema input leaves the request
   * pending with a correction message; a valid reply resolves the request.
   * `options.plain` skips hand-card parsing entirely and resolves the text as
   * an ordinary assistant message with no tool calls.
   * Returns a plain result suitable for a JSON HTTP response.
   */
  submit(sessionId, pendingId, responseText, options = {}) {
    const key = String(sessionId)
    const entry = this.pending.get(key)
    if (entry === undefined || entry.id !== pendingId) {
      return {
        ok: false,
        stale: true,
        error: {
          code: 'STALE_PENDING',
          message: '这份等待已经结束，或已被其他窗口处理。请以上面最新的提示包为准。',
        },
        snapshot: this.snapshot(key),
      }
    }
    if (typeof responseText !== 'string') {
      return {
        ok: false,
        error: { code: 'INVALID_REQUEST', message: '粘贴的回复必须是文本。' },
        snapshot: this.snapshot(key),
      }
    }
    if (responseText.length > MAX_REPLY_CHARS) {
      return {
        ok: false,
        error: {
          code: 'REPLY_TOO_LARGE',
          message: `粘贴的回复超过 ${MAX_REPLY_CHARS.toLocaleString('en-US')} 个字符，请精简后再试。`,
        },
        snapshot: this.snapshot(key),
      }
    }
    // "Plain" is an explicit user decision to treat the pasted text as an
    // ordinary assistant message even when it contains native tool markup.
    // It never executes anything: the adapter only emits a text block.
    if (options?.plain === true) {
      const text = responseText.replace(/\r\n?/g, '\n').trim()
      if (text === '') {
        entry.error = { code: 'EMPTY_RESPONSE', message: '回复是空的。请把网页 AI 的完整回复粘贴回来。' }
        this.notify(key)
        return {
          ok: false,
          error: publicError(entry.error),
          snapshot: this.snapshot(key),
        }
      }
      entry.error = null
      this.pending.delete(key)
      this.lastAccepted.set(key, { anchorLength: entry.requestLength, digest: entry.requestDigest })
      this.notify(key)
      entry.resolve({ text, calls: [] })
      return { ok: true, plain: true, snapshot: this.snapshot(key) }
    }

    let parsed
    try {
      parsed = parseHandResponse(responseText, entry.tools)
    } catch (error) {
      entry.attempts += 1
      entry.error = error instanceof HandError
        ? { code: error.code, message: error.message }
        : { code: 'INVALID_HAND', message: error instanceof Error ? error.message : String(error) }
      this.notify(key)
      return { ok: false, error: publicError(entry.error), snapshot: this.snapshot(key) }
    }

    entry.error = null
    this.pending.delete(key)
    this.lastAccepted.set(key, { anchorLength: entry.requestLength, digest: entry.requestDigest })
    this.notify(key)
    entry.resolve({ text: parsed.text, calls: parsed.calls })
    return { ok: true, snapshot: this.snapshot(key) }
  }

  /**
   * Drop and reject one pending entry (abort, stream teardown, plugin unload).
   * Returns false when the entry is already settled.
   */
  cancel(entry, error) {
    const current = this.pending.get(entry.sessionId)
    if (current !== entry) return false
    this.pending.delete(entry.sessionId)
    this.notify(entry.sessionId)
    entry.reject(error instanceof Error ? error : new BridgeError(String(error), 'CANCELLED'))
    return true
  }

  /** Reject everything outstanding and close plugin-owned streams. */
  dispose() {
    if (this.disposed) return
    this.disposed = true
    const entries = [...this.pending.values()]
    const sessions = [...new Set(entries.map(entry => entry.sessionId))]
    this.pending.clear()
    for (const entry of entries) {
      entry.reject(new BridgeError('能工智人插件已卸载，等待中的请求已取消。', 'UNAVAILABLE'))
    }
    for (const sessionId of sessions) this.notify(sessionId)
    for (const callback of [...this.disposeCallbacks]) {
      try {
        callback()
      } catch {
        // Continue disposing the rest.
      }
    }
    this.disposeCallbacks.clear()
    this.listeners.clear()
    this.lastAccepted.clear()
  }
}
