import test from 'node:test'
import assert from 'node:assert/strict'
import { NengongAdapter } from '../index.js'
import { NengongBridge } from '../lib/bridge.js'

const tools = [
  {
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
  },
  {
    name: 'read',
    description: 'Read a file.',
    parameters: {
      type: 'object',
      properties: {
        file_path: { type: 'string' },
      },
      required: ['file_path'],
    },
  },
]

function options(overrides = {}) {
  return {
    provider: 'nengong',
    model: 'nengong',
    sessionId: 'session-a',
    messages: [
      { role: 'system', content: [{ type: 'text', text: 'SYSTEM' }] },
      { role: 'user', content: [{ type: 'text', text: 'List the files.' }] },
    ],
    tools,
    ...overrides,
  }
}

async function waitForPending(bridge, sessionId) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const pending = bridge.snapshot(sessionId).pending
    if (pending !== null) return pending
    await new Promise(resolve => setImmediate(resolve))
  }
  throw new Error('bridge never exposed a pending prompt')
}

function collect(stream) {
  const chunks = []
  let caught
  const done = (async () => {
    try {
      for await (const chunk of stream) chunks.push(chunk)
    } catch (error) {
      caught = error
    }
  })()
  return { chunks, done, error: () => caught }
}

async function settled(done) {
  return Promise.race([
    done.then(() => true),
    new Promise(resolve => setTimeout(() => resolve(false), 20)),
  ])
}

test('adapter advertises 能工智人 and declares no paid model route', async () => {
  const bridge = new NengongBridge()
  const adapter = new NengongAdapter(bridge)
  assert.deepEqual(adapter.providerInfo('nengong'), { id: 'nengong', name: '网页 AI 桥接' })
  assert.deepEqual(adapter.providerRetryPolicy('nengong'), {
    mode: 'normal',
    maxRetries: 0,
    retryableCodes: ['EMPTY_RESPONSE'],
    initialDelayMs: 100,
    maxDelayMs: 100,
    jitterRatio: 0,
  })
  assert.deepEqual(await adapter.listModels('nengong'), [{
    provider: 'nengong',
    id: 'nengong',
    name: '能工智人',
    description: '不调用模型 API：复制完整上下文到网页 AI，再把回复粘回来驱动工具。',
    inputModalities: ['text'],
    badge: { text: { en: 'Manual', zh: '手动' }, tone: 'info' },
  }])
  const info = await adapter.resolveModel('nengong', 'nengong')
  assert.equal(info.provider, 'nengong')
  assert.equal(info.id, 'nengong')
  assert.equal(info.name, '能工智人')
  assert.deepEqual(info.inputModalities, ['text'])
  assert.deepEqual(info.context, { contextWindow: 1_000_000 })
  const prepared = await adapter.prepareCall('nengong', 'nengong')
  assert.equal(prepared.model.provider, 'nengong')
  assert.equal(prepared.model.id, 'nengong')
  assert.equal(typeof prepared.stream, 'function')
  // DSH 0.4's LlmAdapter base class exposes these; the duck-typed adapter must too.
  assert.equal(adapter.imageRequestPricing('nengong', 'nengong'), undefined)
  assert.deepEqual(
    adapter.imageRequestTarget('nengong', 'nengong', { width: 100, height: 80, bytes: 2048 }),
    { width: 100, height: 80, maxImageBytes: 2048, imageTargetBytes: 2048 },
  )
})

test('auxiliary requests fail immediately instead of opening a paste panel', async () => {
  const bridge = new NengongBridge()
  const adapter = new NengongAdapter(bridge)
  const run = collect(adapter.stream(options({ purpose: 'session-title' })))
  await run.done
  assert.equal(run.error(), undefined)
  assert.deepEqual(run.chunks, [{
    type: 'finish',
    reason: {
      kind: 'error',
      failure: {
        code: 'UNSUPPORTED_OPTION',
        message: '能工智人只处理交互主对话，不执行自动辅助请求（session-title）。',
      },
    },
  }])
  assert.equal(bridge.snapshot('session-a').pending, null)
})

test('a main request waits, then streams text and tool calls in DSH block format', async () => {
  const bridge = new NengongBridge()
  const adapter = new NengongAdapter(bridge)
  const run = collect(adapter.stream(options()))
  const pending = await waitForPending(bridge, 'session-a')
  assert.equal(pending.mode, 'full')
  assert.match(pending.prompt, /### 工具 pwsh/)

  const reply = [
    '我先检查工作区。',
    '',
    '@@call pwsh',
    'description: List files',
    'command: Get-ChildItem',
    '@@end',
    '@@call read',
    'file_path: README.md',
    '@@end',
  ].join('\n')
  assert.equal(bridge.submit('session-a', pending.id, reply).ok, true)
  await run.done
  assert.equal(run.error(), undefined)
  assert.deepEqual(run.chunks.map(chunk => chunk.type), [
    'block-start', 'text-delta', 'block-end',
    'block-start', 'tool-call-delta', 'block-end',
    'block-start', 'tool-call-delta', 'block-end',
    'finish',
  ])
  assert.deepEqual(run.chunks[0], { type: 'block-start', index: 0, blockType: 'text' })
  assert.equal(run.chunks[1].text, '我先检查工作区。')
  assert.deepEqual(run.chunks[2].block, { type: 'text', text: '我先检查工作区。' })
  assert.equal(run.chunks[4].name, 'pwsh')
  assert.deepEqual(JSON.parse(run.chunks[4].argumentsDelta), {
    description: 'List files',
    command: 'Get-ChildItem',
  })
  assert.deepEqual(run.chunks[5].block, {
    type: 'tool-call',
    id: run.chunks[4].id,
    name: 'pwsh',
    arguments: run.chunks[4].argumentsDelta,
  })
  assert.equal(run.chunks[7].name, 'read')
  assert.deepEqual(JSON.parse(run.chunks[7].argumentsDelta), { file_path: 'README.md' })
  assert.notEqual(run.chunks[4].id, run.chunks[7].id)
  assert.deepEqual(run.chunks.at(-1), {
    type: 'finish',
    reason: { kind: 'tool-calls' },
  })
})

test('the next adapter step uses the incremental package and a final answer ends with stop', async () => {
  const bridge = new NengongBridge()
  const adapter = new NengongAdapter(bridge)
  const first = collect(adapter.stream(options()))
  const firstPending = await waitForPending(bridge, 'session-a')
  bridge.submit('session-a', firstPending.id, [
    '@@call pwsh',
    'description: List files',
    'command: Get-ChildItem',
    '@@end',
  ].join('\n'))
  await first.done

  const blocks = first.chunks.filter(chunk => chunk.type === 'block-end').map(chunk => chunk.block)
  const toolCall = blocks.find(block => block.type === 'tool-call')
  const assistantEcho = {
    role: 'assistant',
    content: blocks,
  }
  const toolResult = {
    role: 'tool',
    toolCallId: toolCall.id,
    content: [{ type: 'text', text: 'FILES: a.txt, b.txt' }],
  }
  const nextRun = collect(adapter.stream(options({
    messages: [
      { role: 'system', content: [{ type: 'text', text: 'SYSTEM' }] },
      { role: 'user', content: [{ type: 'text', text: 'List the files.' }] },
      assistantEcho,
      toolResult,
    ],
  })))
  const nextPending = await waitForPending(bridge, 'session-a')
  assert.equal(nextPending.mode, 'incremental')
  assert.match(nextPending.prompt, /FILES: a\.txt, b\.txt/)
  assert.doesNotMatch(nextPending.prompt, /### 工具 pwsh/)
  assert.equal(nextPending.stats.promptChars < nextPending.stats.fullPromptChars, true)

  bridge.submit('session-a', nextPending.id, '完成：有两个文件，a.txt 和 b.txt。')
  await nextRun.done
  assert.deepEqual(nextRun.chunks.map(chunk => chunk.type), [
    'block-start', 'text-delta', 'block-end', 'finish',
  ])
  assert.equal(nextRun.chunks[1].text, '完成：有两个文件，a.txt 和 b.txt。')
  assert.deepEqual(nextRun.chunks.at(-1), { type: 'finish', reason: { kind: 'stop' } })
})

test('invalid paste does not resolve or emit any chunks; a later valid paste does', async () => {
  const bridge = new NengongBridge()
  const adapter = new NengongAdapter(bridge)
  const run = collect(adapter.stream(options({ sessionId: 'session-invalid' })))
  const pending = await waitForPending(bridge, 'session-invalid')

  const bad = bridge.submit('session-invalid', pending.id, '@@call missing_tool\nx: 1\n@@end')
  assert.equal(bad.ok, false)
  assert.equal(await settled(run.done), false)
  assert.equal(run.chunks.length, 0)

  bridge.submit('session-invalid', pending.id, '现在完成了。')
  await run.done
  assert.deepEqual(run.chunks.at(-1), { type: 'finish', reason: { kind: 'stop' } })
  assert.equal(run.error(), undefined)
})

test('a plain-text submission streams native markup as an ordinary text block', async () => {
  const bridge = new NengongBridge()
  const adapter = new NengongAdapter(bridge)
  const run = collect(adapter.stream(options({ sessionId: 'session-plain' })))
  const pending = await waitForPending(bridge, 'session-plain')
  const text = '< | | DSML | | calls>\n正文里的原生标记\n</ | | DSML | | calls>'

  assert.equal(bridge.submit('session-plain', pending.id, text, { plain: true }).ok, true)
  await run.done
  assert.equal(run.error(), undefined)
  assert.deepEqual(run.chunks.map(chunk => chunk.type), [
    'block-start', 'text-delta', 'block-end', 'finish',
  ])
  assert.equal(run.chunks[1].text, text)
  assert.deepEqual(run.chunks.at(-1), { type: 'finish', reason: { kind: 'stop' } })
})

test('aborting the DSH request removes the pending prompt and yields an aborted finish', async () => {
  const bridge = new NengongBridge()
  const adapter = new NengongAdapter(bridge)
  const abort = new AbortController()
  const events = []
  bridge.subscribe('session-abort', snapshot => events.push(snapshot))
  const run = collect(adapter.stream(options({ sessionId: 'session-abort', signal: abort.signal })))
  await waitForPending(bridge, 'session-abort')

  abort.abort()
  await run.done
  assert.equal(run.error(), undefined)
  assert.equal(bridge.snapshot('session-abort').pending, null)
  assert.equal(events.at(-1).pending, null)
  assert.deepEqual(run.chunks, [{
    type: 'finish',
    reason: {
      kind: 'aborted',
      failure: { code: 'ABORTED', message: '已取消等待网页 AI 回复。' },
    },
  }])
})

test('an already-aborted request never opens a panel', async () => {
  const bridge = new NengongBridge()
  const adapter = new NengongAdapter(bridge)
  const abort = new AbortController()
  abort.abort()
  const run = collect(adapter.stream(options({ sessionId: 'session-pretty', signal: abort.signal })))
  await run.done
  assert.equal(run.chunks.at(-1).reason.kind, 'aborted')
  assert.equal(bridge.snapshot('session-pretty').pending, null)
})

test('plugin disposal rejects a waiting call with a visible error finish', async () => {
  const bridge = new NengongBridge()
  const adapter = new NengongAdapter(bridge)
  const run = collect(adapter.stream(options({ sessionId: 'session-dispose' })))
  await waitForPending(bridge, 'session-dispose')
  bridge.dispose()
  await run.done
  assert.equal(run.chunks.length, 1)
  assert.equal(run.chunks[0].type, 'finish')
  assert.equal(run.chunks[0].reason.kind, 'error')
  assert.equal(run.chunks[0].reason.failure.code, 'UNAVAILABLE')
})

test('a second call in the same Session fails cleanly while the first is waiting', async () => {
  const bridge = new NengongBridge()
  const adapter = new NengongAdapter(bridge)
  const first = collect(adapter.stream(options({ sessionId: 'session-busy' })))
  const pending = await waitForPending(bridge, 'session-busy')

  const second = collect(adapter.stream(options({ sessionId: 'session-busy' })))
  await second.done
  assert.equal(second.chunks.length, 1)
  assert.equal(second.chunks[0].reason.kind, 'error')
  assert.equal(second.chunks[0].reason.failure.code, 'ALREADY_PENDING')
  assert.equal(bridge.snapshot('session-busy').pending.id, pending.id)

  bridge.submit('session-busy', pending.id, 'done')
  await first.done
})

test('a request without sessionId fails without hanging', async () => {
  const adapter = new NengongAdapter(new NengongBridge())
  const run = collect(adapter.stream(options({ sessionId: undefined })))
  await run.done
  assert.equal(run.chunks.length, 1)
  assert.equal(run.chunks[0].reason.failure.code, 'INVALID_REQUEST')
})
