import test from 'node:test'
import assert from 'node:assert/strict'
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
]

const system = { role: 'system', content: [{ type: 'text', text: 'SYSTEM-RULES' }] }
const user = { role: 'user', content: [{ type: 'text', text: 'FIRST-USER-PROMPT' }] }
const assistantCall = {
  role: 'assistant',
  content: [
    { type: 'text', text: '' },
    {
      type: 'tool-call',
      id: 'call-1',
      name: 'pwsh',
      arguments: '{"description":"List files","command":"Get-ChildItem"}',
    },
  ],
}
const toolResult = {
  role: 'tool',
  toolCallId: 'call-1',
  content: [{ type: 'text', text: 'TOOL-RESULT-MARKER' }],
}
const assistantFinal = {
  role: 'assistant',
  content: [{ type: 'text', text: 'FIRST-FINAL-ANSWER' }],
}
const nextUser = { role: 'user', content: [{ type: 'text', text: 'SECOND-USER-PROMPT' }] }

const validToolReply = [
  '先列一下文件。',
  '',
  '@@call pwsh',
  'description: List files',
  'command: Get-ChildItem',
  '@@end',
].join('\n')

test('first request is a full package; a valid reply resolves the waiter and is recorded', async () => {
  const bridge = new NengongBridge({ now: () => 1234 })
  const entry = bridge.open({ sessionId: 's1', messages: [system, user], tools })
  assert.equal(entry.mode, 'full')
  const snapshot = bridge.snapshot('s1').pending
  assert.equal(snapshot.createdAt, 1234)
  assert.equal(snapshot.stats.toolCount, 1)
  assert.match(snapshot.prompt, /SYSTEM-RULES/)
  assert.match(snapshot.prompt, /FIRST-USER-PROMPT/)
  assert.match(snapshot.fullPrompt, /### 工具 pwsh/)
  assert.equal(snapshot.attempts, 0)

  const result = bridge.submit('s1', entry.id, validToolReply)
  assert.equal(result.ok, true)
  assert.equal(result.snapshot.pending, null)
  const parsed = await entry.done
  assert.deepEqual(parsed, {
    text: '先列一下文件。',
    calls: [{ name: 'pwsh', args: { description: 'List files', command: 'Get-ChildItem' } }],
  })
  assert.equal(bridge.snapshot('s1').pending, null)
})

test('after a tool result the default package is incremental and omits the assistant echo', async () => {
  const bridge = new NengongBridge()
  const first = bridge.open({ sessionId: 's2', messages: [system, user], tools })
  bridge.submit('s2', first.id, validToolReply)
  await first.done

  const messages2 = [system, user, assistantCall, toolResult]
  const second = bridge.open({ sessionId: 's2', messages: messages2, tools })
  const snapshot = bridge.snapshot('s2').pending
  assert.equal(second.mode, 'incremental')
  assert.equal(snapshot.mode, 'incremental')
  assert.match(snapshot.prompt, /^# 能工智人 · 增量包/)
  assert.match(snapshot.prompt, /TOOL-RESULT-MARKER/)
  assert.match(snapshot.prompt, /工具结果 · pwsh · 成功/)
  assert.doesNotMatch(snapshot.prompt, /SYSTEM-RULES/)
  assert.doesNotMatch(snapshot.prompt, /FIRST-USER-PROMPT/)
  assert.doesNotMatch(snapshot.prompt, /### 工具 pwsh/)
  assert.doesNotMatch(snapshot.prompt, /@@call pwsh/)
  assert.ok(snapshot.stats.promptChars < snapshot.stats.fullPromptChars)
  assert.match(snapshot.fullPrompt, /^# 能工智人 · 完整工作包/)
  assert.match(snapshot.fullPrompt, /SYSTEM-RULES/)
  assert.match(snapshot.fullPrompt, /TOOL-RESULT-MARKER/)

  const final = bridge.submit('s2', second.id, '这是最终回答。')
  assert.equal(final.ok, true)
  assert.deepEqual(await second.done, { text: '这是最终回答。', calls: [] })
})

test('a later user turn is incremental: only the new user message is copied', async () => {
  const bridge = new NengongBridge()
  const first = bridge.open({ sessionId: 's3', messages: [system, user], tools })
  bridge.submit('s3', first.id, validToolReply)
  await first.done

  const second = bridge.open({
    sessionId: 's3',
    messages: [system, user, assistantCall, toolResult],
    tools,
  })
  bridge.submit('s3', second.id, 'FIRST-FINAL-ANSWER')
  await second.done

  const third = bridge.open({
    sessionId: 's3',
    messages: [system, user, assistantCall, toolResult, assistantFinal, nextUser],
    tools,
  })
  const snapshot = bridge.snapshot('s3').pending
  assert.equal(third.mode, 'incremental')
  assert.match(snapshot.prompt, /SECOND-USER-PROMPT/)
  assert.doesNotMatch(snapshot.prompt, /FIRST-FINAL-ANSWER/)
  assert.doesNotMatch(snapshot.prompt, /TOOL-RESULT-MARKER/)
  assert.doesNotMatch(snapshot.prompt, /FIRST-USER-PROMPT/)
})

test('changing or compacting older history falls back to a full package', async () => {
  const bridge = new NengongBridge()
  const first = bridge.open({ sessionId: 's4', messages: [system, user], tools })
  bridge.submit('s4', first.id, validToolReply)
  await first.done

  const changedUser = { role: 'user', content: [{ type: 'text', text: 'EDITED-USER-PROMPT' }] }
  const next = bridge.open({
    sessionId: 's4',
    messages: [system, changedUser, assistantCall, toolResult],
    tools,
  })
  assert.equal(next.mode, 'full')
  const snapshot = bridge.snapshot('s4').pending
  assert.match(snapshot.prompt, /EDITED-USER-PROMPT/)
  assert.match(snapshot.prompt, /SYSTEM-RULES/)
  assert.equal(snapshot.stats.promptChars, snapshot.stats.fullPromptChars)
})

test('invalid or stale submissions give actionable feedback and keep the request pending', async () => {
  const bridge = new NengongBridge()
  const entry = bridge.open({ sessionId: 's5', messages: [system, user], tools })

  const invalid = bridge.submit('s5', entry.id, '@@call pwsh\ndescription: Missing command\n@@end')
  assert.equal(invalid.ok, false)
  assert.match(invalid.error.message, /缺少必填字段 command/)
  assert.equal(invalid.snapshot.pending.id, entry.id)
  assert.equal(invalid.snapshot.pending.attempts, 1)
  assert.match(invalid.snapshot.pending.error.message, /command/)

  const wrongId = bridge.submit('s5', 'not-the-current-id', validToolReply)
  assert.equal(wrongId.ok, false)
  assert.equal(wrongId.stale, true)
  assert.equal(wrongId.error.code, 'STALE_PENDING')
  assert.equal(bridge.snapshot('s5').pending.id, entry.id)

  const stillPending = await Promise.race([
    entry.done.then(() => false),
    new Promise(resolve => setTimeout(() => resolve(true), 15)),
  ])
  assert.equal(stillPending, true)

  const valid = bridge.submit('s5', entry.id, validToolReply)
  assert.equal(valid.ok, true)
  assert.deepEqual((await entry.done).calls[0].name, 'pwsh')
})

test('state listeners receive pending, invalid-attempt, resolved, and cancel notifications', async () => {
  const bridge = new NengongBridge()
  const events = []
  const unsubscribe = bridge.subscribe('s6', snapshot => events.push(snapshot))

  const entry = bridge.open({ sessionId: 's6', messages: [user], tools })
  assert.equal(events.length, 1)
  assert.equal(events[0].pending.id, entry.id)

  bridge.submit('s6', entry.id, '')
  assert.equal(events.length, 2)
  assert.equal(events[1].pending.attempts, 1)

  bridge.submit('s6', entry.id, 'done')
  await entry.done
  assert.equal(events.length, 3)
  assert.equal(events[2].pending, null)

  const second = bridge.open({ sessionId: 's6', messages: [user, assistantFinal, nextUser], tools })
  assert.equal(events.length, 4)
  const cancellation = new Error('stop')
  assert.equal(bridge.cancel(second, cancellation), true)
  await assert.rejects(second.done, /stop/)
  assert.equal(events.at(-1).pending, null)
  assert.equal(bridge.cancel(second, cancellation), false)
  unsubscribe()
})

test('dispose rejects waiting requests and runs stream close callbacks once', async () => {
  const bridge = new NengongBridge()
  const entry = bridge.open({ sessionId: 's7', messages: [user], tools })
  let closed = 0
  bridge.onDispose(() => { closed += 1 })
  bridge.dispose()
  await assert.rejects(entry.done, /卸载/)
  assert.equal(closed, 1)
  assert.equal(bridge.snapshot('s7').pending, null)
  assert.throws(() => bridge.open({ sessionId: 's7', messages: [user], tools }), /卸载/)
  bridge.dispose()
  assert.equal(closed, 1)
})

test('a listener exception cannot block other state listeners', () => {
  const bridge = new NengongBridge()
  const seen = []
  bridge.subscribe('s8', () => { throw new Error('dead stream') })
  bridge.subscribe('s8', snapshot => seen.push(snapshot))
  bridge.open({ sessionId: 's8', messages: [user], tools })
  assert.equal(seen.length, 1)
  assert.notEqual(seen[0].pending, null)
})

test('oversized replies are rejected before parsing and do not resolve the waiter', async () => {
  const bridge = new NengongBridge()
  const entry = bridge.open({ sessionId: 's9', messages: [user], tools })
  const result = bridge.submit('s9', entry.id, 'x'.repeat(4_000_001))
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'REPLY_TOO_LARGE')
  assert.notEqual(bridge.snapshot('s9').pending, null)
  bridge.submit('s9', entry.id, 'ok')
  await entry.done
})

test('a stray DSML reply is reported as an unexecuted correction and keeps the request pending', async () => {
  const bridge = new NengongBridge()
  const entry = bridge.open({ sessionId: 's10', messages: [user], tools })
  const result = bridge.submit(
    's10',
    entry.id,
    '< | | DSML | | calls>\n< | | DSML | | invoke name="pwsh">\n</ | | DSML | | invoke>\n</ | | DSML | | calls>',
  )
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'UNSUPPORTED_TOOL_MARKUP')
  assert.match(result.error.message, /DSML.*没有执行任何工具.*重试/)
  assert.equal(result.snapshot.pending.id, entry.id)
  assert.equal(result.snapshot.pending.attempts, 1)
  assert.equal(bridge.submit('s10', entry.id, 'done').ok, true)
  assert.deepEqual(await entry.done, { text: 'done', calls: [] })
})

test('an explicit plain-text submit accepts native markup without executing anything', async () => {
  const bridge = new NengongBridge()
  const entry = bridge.open({ sessionId: 's11', messages: [user], tools })
  const dsml = [
    '这是正文里夹带的原生标记。',
    '< | | DSML | | calls>',
    '< | | DSML | | invoke name="pwsh">',
    '</ | | DSML | | invoke>',
    '</ | | DSML | | calls>',
  ].join('\n')

  const rejected = bridge.submit('s11', entry.id, dsml)
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'UNSUPPORTED_TOOL_MARKUP')
  assert.equal(rejected.snapshot.pending.attempts, 1)

  // The hand-card parser still rejects it; the user can choose plain text.
  const plain = bridge.submit('s11', entry.id, dsml, { plain: true })
  assert.equal(plain.ok, true)
  assert.equal(plain.plain, true)
  assert.equal(plain.snapshot.pending, null)
  assert.deepEqual(await entry.done, { text: dsml, calls: [] })
  assert.equal(bridge.snapshot('s11').pending, null)
})

test('plain-text submit never turns @@call blocks into tool calls and rejects empty input', async () => {
  const bridge = new NengongBridge()
  const entry = bridge.open({ sessionId: 's12', messages: [user], tools })
  const text = '@@call pwsh\ndescription: List files\ncommand: Get-ChildItem\n@@end'

  const empty = bridge.submit('s12', entry.id, '   \n  ', { plain: true })
  assert.equal(empty.ok, false)
  assert.equal(empty.error.code, 'EMPTY_RESPONSE')
  assert.equal(empty.snapshot.pending.id, entry.id)
  assert.equal(empty.snapshot.pending.attempts, 0)

  const plain = bridge.submit('s12', entry.id, text, { plain: true })
  assert.equal(plain.ok, true)
  assert.deepEqual(await entry.done, { text, calls: [] })
})

test('plain-text submission still records the anchor for the next incremental round', async () => {
  const bridge = new NengongBridge()
  const first = bridge.open({ sessionId: 's13', messages: [system, user], tools })
  const plainReply = '第一轮直接当正文发送。'
  assert.equal(bridge.submit('s13', first.id, plainReply, { plain: true }).ok, true)
  await first.done

  const plainAssistant = { role: 'assistant', content: [{ type: 'text', text: plainReply }] }
  const second = bridge.open({
    sessionId: 's13',
    messages: [system, user, plainAssistant, nextUser],
    tools,
  })
  assert.equal(second.mode, 'incremental')
  const snapshot = bridge.snapshot('s13').pending
  assert.match(snapshot.prompt, /SECOND-USER-PROMPT/)
  assert.doesNotMatch(snapshot.prompt, /第一轮直接当正文发送/)
})
