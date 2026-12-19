/**
 * Authenticated browser routes under the shared `/api` channel. They are
 * registered with `ctx.connection.fetch`, so DSH's existing browser-trust and
 * owner-only admission policy applies; no separate web server or CORS surface
 * is created.
 */

import {
  API_EVENTS,
  API_STATE,
  API_SUBMIT,
  MAX_REPLY_CHARS,
} from './constants.js'

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS })
}

function sessionIdOf(request) {
  const value = new URL(request.url).searchParams.get('sessionId') ?? ''
  return value.length > 0 && value.length <= 512 ? value : undefined
}

function stateResponse(request, bridge) {
  const sessionId = sessionIdOf(request)
  if (sessionId === undefined) {
    return json({ error: { code: 'INVALID_SESSION', message: '缺少有效的 sessionId。' } }, 400)
  }
  return json(bridge.snapshot(sessionId))
}

function eventsResponse(request, bridge) {
  const sessionId = sessionIdOf(request)
  if (sessionId === undefined) {
    return json({ error: { code: 'INVALID_SESSION', message: '缺少有效的 sessionId。' } }, 400)
  }
  const encoder = new TextEncoder()
  let cleanup = () => {}
  let removeDispose = () => {}

  const stream = new ReadableStream({
    start(controller) {
      let closed = false
      let heartbeat
      const write = (text) => {
        if (closed) return
        try {
          controller.enqueue(encoder.encode(text))
        } catch {
          cleanup()
        }
      }
      const send = snapshot => write(`data: ${JSON.stringify(snapshot)}\n\n`)

      cleanup = () => {
        if (closed) return
        closed = true
        unsubscribe()
        clearInterval(heartbeat)
        request.signal.removeEventListener('abort', cleanup)
        removeDispose()
        try {
          controller.close()
        } catch {
          // Already closed/cancelled.
        }
      }

      const unsubscribe = bridge.subscribe(sessionId, send)
      // bridge.dispose() notifies subscribers (sending pending:null for any
      // outstanding request) before it runs this close-only callback.
      removeDispose = bridge.onDispose(() => { cleanup() })
      request.signal.addEventListener('abort', cleanup, { once: true })
      send(bridge.snapshot(sessionId))
      if (request.signal.aborted) {
        cleanup()
        return
      }
      heartbeat = setInterval(() => write(': keep-alive\n\n'), 15_000)
      heartbeat.unref?.()
    },
    cancel() {
      cleanup()
    },
  })

  return new Response(stream, {
    status: 200,
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store, no-transform',
      'x-accel-buffering': 'no',
    },
  })
}

async function submitResponse(request, bridge) {
  let body
  try {
    body = await request.json()
  } catch {
    return json({ ok: false, error: { code: 'INVALID_REQUEST', message: '请求体不是有效的 JSON。' } }, 400)
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return json({ ok: false, error: { code: 'INVALID_REQUEST', message: '请求体格式无效。' } }, 400)
  }
  const { sessionId, pendingId, responseText, mode } = body
  if (typeof sessionId !== 'string' || sessionId.length === 0 || sessionId.length > 512) {
    return json({ ok: false, error: { code: 'INVALID_SESSION', message: '缺少有效的 sessionId。' } }, 400)
  }
  if (typeof pendingId !== 'string' || pendingId.length === 0 || pendingId.length > 200) {
    return json({ ok: false, error: { code: 'INVALID_REQUEST', message: '缺少有效的 pendingId。' } }, 400)
  }
  if (typeof responseText !== 'string') {
    return json({ ok: false, error: { code: 'INVALID_REQUEST', message: '粘贴的回复必须是文本。' } }, 400)
  }
  if (mode !== undefined && mode !== 'plain') {
    return json({ ok: false, error: { code: 'INVALID_REQUEST', message: '未知的提交模式。' } }, 400)
  }
  if (responseText.length > MAX_REPLY_CHARS) {
    return json({
      ok: false,
      error: {
        code: 'REPLY_TOO_LARGE',
        message: `粘贴的回复超过 ${MAX_REPLY_CHARS.toLocaleString('en-US')} 个字符，请精简后再试。`,
      },
    }, 413)
  }
  const result = bridge.submit(sessionId, pendingId, responseText, { plain: mode === 'plain' })
  return json(result, result.ok ? 200 : result.stale ? 409 : 200)
}

/**
 * Build exact Fetch routes for `ctx.connection.fetch.register`.
 */
export function bridgeRoutes(bridge) {
  return [
    {
      path: API_STATE,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: request => stateResponse(request, bridge),
    },
    {
      path: API_EVENTS,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: request => eventsResponse(request, bridge),
    },
    {
      path: API_SUBMIT,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: request => submitResponse(request, bridge),
    },
  ]
}
