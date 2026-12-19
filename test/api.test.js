import test from 'node:test'
import assert from 'node:assert/strict'
import { bridgeRoutes } from '../lib/api.js'
import { NengongBridge } from '../lib/bridge.js'

const tools = [{
  name: 'pwsh',
  description: 'Run a command.',
  parameters: {
    type: 'object',
    properties: {
      description: { type: 'string' },
      command: { type: 'string' },
    },
    required: ['description', 'command'],
  },
}]

const messages = [
  { role: 'system', content: [{ type: 'text', text: 'SYSTEM' }] },
  { role: 'user', content: [{ type: 'text', text: 'List files.' }] },
]

function routeMap(bridge) {
  return new Map(bridgeRoutes(bridge).map(route => [route.path, route]))
}

async function readChunk(reader, timeoutMs = 1000) {
  let timer
  try {
    return await Promise.race([
      reader.read(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timed out waiting for stream data')), timeoutMs)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

function sseJson(chunk) {
  const text = new TextDecoder().decode(chunk)
  const line = text.split('\n').find(line => line.startsWith('data: '))
  return line === undefined ? undefined : JSON.parse(line.slice(6))
}

test('state route returns the pending snapshot and validates sessionId', async () => {
  const bridge = new NengongBridge()
  const routes = routeMap(bridge)
  const route = routes.get('/api/nengong/state')
  assert.deepEqual(route.methods, ['GET'])
  assert.equal(route.requestBody, 'buffered')

  const missing = await route.fetch(new Request('http://localhost/api/nengong/state'))
  assert.equal(missing.status, 400)
  assert.equal((await missing.json()).error.code, 'INVALID_SESSION')

  const empty = await route.fetch(new Request('http://localhost/api/nengong/state?sessionId=api-state'))
  assert.equal(empty.status, 200)
  assert.equal(empty.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await empty.json(), { pending: null })

  const entry = bridge.open({ sessionId: 'api-state', messages, tools })
  const response = await route.fetch(new Request('http://localhost/api/nengong/state?sessionId=api-state'))
  const snapshot = await response.json()
  assert.equal(snapshot.pending.id, entry.id)
  assert.equal(snapshot.pending.mode, 'full')
  assert.match(snapshot.pending.prompt, /SYSTEM/)
})

test('submit route resolves valid replies and returns corrective feedback for protocol mistakes', async () => {
  const bridge = new NengongBridge()
  const routes = routeMap(bridge)
  const route = routes.get('/api/nengong/submit')
  assert.deepEqual(route.methods, ['POST'])

  const entry = bridge.open({ sessionId: 'api-submit', messages, tools })
  const call = (body) => route.fetch(new Request('http://localhost/api/nengong/submit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))

  const malformed = await call({ sessionId: 'api-submit', pendingId: entry.id })
  assert.equal(malformed.status, 400)
  assert.equal((await malformed.json()).error.code, 'INVALID_REQUEST')

  const invalid = await call({
    sessionId: 'api-submit',
    pendingId: entry.id,
    responseText: '@@call pwsh\ndescription: no command\n@@end',
  })
  assert.equal(invalid.status, 200)
  const invalidBody = await invalid.json()
  assert.equal(invalidBody.ok, false)
  assert.match(invalidBody.error.message, /缺少必填字段 command/)
  assert.equal(invalidBody.snapshot.pending.attempts, 1)

  const valid = await call({
    sessionId: 'api-submit',
    pendingId: entry.id,
    responseText: 'finish with plain text',
  })
  assert.equal(valid.status, 200)
  assert.equal((await valid.json()).ok, true)
  assert.deepEqual(await entry.done, { text: 'finish with plain text', calls: [] })

  const stale = await call({
    sessionId: 'api-submit',
    pendingId: entry.id,
    responseText: 'again',
  })
  assert.equal(stale.status, 409)
  assert.equal((await stale.json()).error.code, 'STALE_PENDING')
})

test('submit route handles invalid bodies and oversized replies without throwing', async () => {
  const bridge = new NengongBridge()
  const route = routeMap(bridge).get('/api/nengong/submit')
  const entry = bridge.open({ sessionId: 'api-limits', messages, tools })

  const notJson = await route.fetch(new Request('http://localhost/api/nengong/submit', {
    method: 'POST',
    body: 'not json',
  }))
  assert.equal(notJson.status, 400)
  assert.equal((await notJson.json()).error.code, 'INVALID_REQUEST')

  const tooLarge = await route.fetch(new Request('http://localhost/api/nengong/submit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      sessionId: 'api-limits',
      pendingId: entry.id,
      responseText: 'x'.repeat(4_000_001),
    }),
  }))
  assert.equal(tooLarge.status, 413)
  assert.equal((await tooLarge.json()).error.code, 'REPLY_TOO_LARGE')
  assert.equal(bridge.snapshot('api-limits').pending.id, entry.id)
  bridge.submit('api-limits', entry.id, 'ok')
  await entry.done
})

test('submit route accepts an explicit plain-text mode and rejects unknown modes', async () => {
  const bridge = new NengongBridge()
  const route = routeMap(bridge).get('/api/nengong/submit')
  const entry = bridge.open({ sessionId: 'api-plain', messages, tools })
  const call = (body) => route.fetch(new Request('http://localhost/api/nengong/submit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))

  const badMode = await call({
    sessionId: 'api-plain',
    pendingId: entry.id,
    responseText: 'hello',
    mode: 'card',
  })
  assert.equal(badMode.status, 400)
  assert.equal((await badMode.json()).error.code, 'INVALID_REQUEST')

  const plain = await call({
    sessionId: 'api-plain',
    pendingId: entry.id,
    responseText: '< | | DSML | | calls>\n正文\n</ | | DSML | | calls>',
    mode: 'plain',
  })
  assert.equal(plain.status, 200)
  const body = await plain.json()
  assert.equal(body.ok, true)
  assert.equal(body.plain, true)
  assert.deepEqual(await entry.done, {
    text: '< | | DSML | | calls>\n正文\n</ | | DSML | | calls>',
    calls: [],
  })
})

test('events route sends the current state, then invalid-attempt and resolved updates', async () => {
  const bridge = new NengongBridge()
  const route = routeMap(bridge).get('/api/nengong/events')
  const abort = new AbortController()
  const response = await route.fetch(new Request(
    'http://localhost/api/nengong/events?sessionId=api-sse',
    { signal: abort.signal },
  ))
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /^text\/event-stream/)
  assert.equal(response.headers.get('cache-control'), 'no-store, no-transform')
  const reader = response.body.getReader()
  assert.deepEqual(sseJson((await readChunk(reader)).value), { pending: null })

  const entry = bridge.open({ sessionId: 'api-sse', messages, tools })
  const created = sseJson((await readChunk(reader)).value)
  assert.equal(created.pending.id, entry.id)

  bridge.submit('api-sse', entry.id, '@@call nope\n@@end')
  const invalid = sseJson((await readChunk(reader)).value)
  assert.equal(invalid.pending.attempts, 1)
  assert.match(invalid.pending.error.message, /不在当前工具清单/)

  bridge.submit('api-sse', entry.id, 'done')
  await entry.done
  const resolved = sseJson((await readChunk(reader)).value)
  assert.equal(resolved.pending, null)

  await reader.cancel()
  assert.equal(bridge.listeners.has('api-sse'), false)
})

test('events route rejects a missing session and closes an open stream on dispose', async () => {
  const bridge = new NengongBridge()
  const route = routeMap(bridge).get('/api/nengong/events')
  const bad = await route.fetch(new Request('http://localhost/api/nengong/events'))
  assert.equal(bad.status, 400)

  const response = await route.fetch(new Request('http://localhost/api/nengong/events?sessionId=api-dispose'))
  const reader = response.body.getReader()
  assert.deepEqual(sseJson((await readChunk(reader)).value), { pending: null })
  const entry = bridge.open({ sessionId: 'api-dispose', messages, tools })
  entry.done.catch(() => {})
  const pendingEvent = sseJson((await readChunk(reader)).value)
  assert.notEqual(pendingEvent.pending, null)

  bridge.dispose()
  const closing = sseJson((await readChunk(reader)).value)
  assert.equal(closing.pending, null)
  const end = await readChunk(reader)
  assert.equal(end.done, true)
})
