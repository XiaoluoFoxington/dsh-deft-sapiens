/**
 * Host half of 能工智人: a model adapter whose "generation" is a pasted reply
 * from a free web AI, plus the authenticated state/submit routes used by the
 * right-sidebar panel in the Web Client.
 */

import { randomUUID } from 'node:crypto'
import { NengongBridge } from './lib/bridge.js'
import { bridgeRoutes } from './lib/api.js'
import {
  DSH_CONTEXT_WINDOW,
  MODEL_DESCRIPTION,
  MODEL_ID,
  MODEL_NAME,
  PROVIDER,
} from './lib/constants.js'

export const inject = ['llm', 'connection']

const NO_RETRY_POLICY = Object.freeze({
  mode: 'normal',
  maxRetries: 0,
  retryableCodes: ['EMPTY_RESPONSE'],
  // `providerRetryPolicy()` returns a RESOLVED policy: DSH 0.4's config
  // schema nests these under `backoff`, but the resolved shape keeps them
  // flat on `ResolvedRetryPolicy` (see dsh-llm/retry-policy.ts).
  initialDelayMs: 100,
  maxDelayMs: 100,
  jitterRatio: 0,
})

function finishError(code, message) {
  return { type: 'finish', reason: { kind: 'error', failure: { code, message } } }
}

function finishAborted(message) {
  return { type: 'finish', reason: { kind: 'aborted', failure: { code: 'ABORTED', message } } }
}

function errorText(error) {
  return error instanceof Error ? error.message : String(error)
}

function errorCode(error) {
  return error !== null && typeof error === 'object' && typeof error.code === 'string'
    ? error.code
    : 'UNKNOWN'
}

class NengongAdapter {
  constructor(bridge, logger) {
    this.bridge = bridge
    this.logger = logger
  }

  providerInfo(provider) {
    return { id: provider, name: '网页 AI 桥接' }
  }

  providerRetryPolicy() {
    return NO_RETRY_POLICY
  }

  // DSH 0.4's LlmAdapter base class supplies these two image helpers as
  // defaults; 能工智人 is a dependency-free duck-typed adapter that does not
  // extend it, so it must expose the same no-op defaults itself. Without
  // `imageRequestPricing` the 0.4 runtime's pricing probe (run while switching
  // models) throws "imageRequestPricing is not a function".
  // Both helpers are synchronous, as the 0.4 contract requires.
  imageRequestPricing() {
    // No image request is ever priced: the adapter declares text-only input.
    return undefined
  }

  imageRequestTarget(_provider, _model, image) {
    // Preserve normalized images as-is (the base class default).
    return {
      width: image.width,
      height: image.height,
      maxImageBytes: image.bytes,
      imageTargetBytes: image.bytes,
    }
  }

  async listModels(provider) {
    return [{
      provider,
      id: MODEL_ID,
      name: MODEL_NAME,
      description: MODEL_DESCRIPTION,
      inputModalities: ['text'],
      badge: {
        text: { en: 'Manual', zh: '手动' },
        tone: 'info',
      },
    }]
  }

  async resolveModel(provider, model) {
    return {
      provider,
      id: model,
      name: model === MODEL_ID ? MODEL_NAME : model,
      description: MODEL_DESCRIPTION,
      inputModalities: ['text'],
      context: { contextWindow: DSH_CONTEXT_WINDOW },
    }
  }

  async prepareCall(provider, model) {
    return {
      model: await this.resolveModel(provider, model),
      stream: options => this.stream(options),
    }
  }

  stream(options) {
    return this.generate(options)
  }

  async * generate(options) {
    // Title generation, compaction, timeline reports, and auto-review are
    // background model calls; there is no human paste panel for them.
    if (options.purpose !== undefined) {
      yield finishError(
        'UNSUPPORTED_OPTION',
        `能工智人只处理交互主对话，不执行自动辅助请求（${String(options.purpose)}）。`,
      )
      return
    }
    if (options.sessionId === undefined) {
      yield finishError('INVALID_REQUEST', '能工智人的模型请求缺少 Session 标识。')
      return
    }
    if (options.signal?.aborted) {
      yield finishAborted('已取消等待网页 AI 回复。')
      return
    }

    let entry
    try {
      entry = this.bridge.open(options)
    } catch (error) {
      yield finishError(errorCode(error), errorText(error))
      return
    }

    const onAbort = () => {
      const error = new Error('已取消等待网页 AI 回复。')
      error.name = 'AbortError'
      error.code = 'ABORTED'
      this.bridge.cancel(entry, error)
    }
    options.signal?.addEventListener('abort', onAbort, { once: true })

    let parsed
    try {
      if (options.signal?.aborted) onAbort()
      parsed = await entry.done
    } catch (error) {
      if (options.signal?.aborted) {
        yield finishAborted('已取消等待网页 AI 回复。')
      } else {
        yield finishError(errorCode(error), errorText(error))
      }
      return
    } finally {
      options.signal?.removeEventListener('abort', onAbort)
      this.bridge.cancel(entry, new Error('模型请求已经结束。'))
    }

    let index = 0
    if (parsed.text !== '') {
      const block = { type: 'text', text: parsed.text }
      yield { type: 'block-start', index, blockType: 'text' }
      yield { type: 'text-delta', index, text: parsed.text }
      yield { type: 'block-end', index, block }
      index += 1
    }

    for (const call of parsed.calls) {
      const id = `nengong_call_${randomUUID().replace(/-/g, '')}`
      // DSH's tool pipeline speaks JSON internally. The web model never sees
      // or writes this JSON; it only produced the hand-card syntax.
      const argumentsJson = JSON.stringify(call.args)
      const block = { type: 'tool-call', id, name: call.name, arguments: argumentsJson }
      yield { type: 'block-start', index, blockType: 'tool-call' }
      yield { type: 'tool-call-delta', index, id, name: call.name, argumentsDelta: argumentsJson }
      yield { type: 'block-end', index, block }
      index += 1
    }

    yield {
      type: 'finish',
      reason: { kind: parsed.calls.length > 0 ? 'tool-calls' : 'stop' },
    }
  }
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  // Fail with a readable log instead of a half-loaded plugin when a DSH build
  // lacks the extension points this plugin relies on. `engines.dsh` normally
  // blocks such a build before this point; this is the runtime backstop.
  const missing = []
  if (typeof ctx.llm?.registerAdapter !== 'function') missing.push('llm.registerAdapter')
  if (typeof ctx.connection?.fetch?.register !== 'function') missing.push('connection.fetch.register')
  if (missing.length > 0) {
    ctx.logger?.error?.(
      `nengong: 当前 DSH 缺少 ${missing.join('、')}，能工智人未启用；请升级到 DSH ^0.4.0-rc.2。`,
    )
    return
  }

  const bridge = new NengongBridge()
  ctx.effect(() => () => { bridge.dispose() }, 'nengong: bridge teardown')

  for (const route of bridgeRoutes(bridge)) {
    try {
      ctx.effect(
        () => ctx.connection.fetch.register(route),
        `nengong: ${route.path}`,
      )
    } catch (error) {
      // One unavailable route must not take down the model adapter.
      ctx.logger?.error?.(`nengong: 注册 ${route.path} 失败：${errorText(error)}`)
    }
  }

  const adapter = new NengongAdapter(bridge, ctx.logger)
  let registration
  try {
    registration = ctx.llm.registerAdapter([PROVIDER], adapter)
  } catch (error) {
    ctx.logger?.error?.(`nengong: 注册模型适配器失败：${errorText(error)}`)
    return
  }
  ctx.effect(() => () => { registration() }, 'nengong: adapter teardown')
  ctx.logger?.info?.('nengong: registered 能工智人 model and paste bridge')
}

export { NengongAdapter }
