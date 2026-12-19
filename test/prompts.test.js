import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildFullPrompt,
  buildIncrementalPrompt,
  describeSchemaType,
  renderMessages,
  renderToolCatalog,
} from '../lib/prompts.js'

const nestedTool = {
  name: 'timeline_tasks',
  description: 'Patch tasks in one tree.',
  parameters: {
    type: 'object',
    properties: {
      tree: { type: 'string', description: 'Existing tree ID.' },
      tasks: {
        type: 'array',
        description: 'Batch of updates.',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            id: { type: 'string', description: 'Stable task ID.' },
            parent: {
              oneOf: [{ type: 'string' }, { type: 'null' }],
              description: 'Omit for a new root; null moves it to root.',
            },
            status: { type: 'string', enum: ['pending', 'active', 'done'] },
            done: { type: 'array', items: { type: 'number' } },
            weight: { type: 'number', description: 'Relative effort.' },
          },
          required: ['id'],
        },
      },
    },
    required: ['tasks'],
  },
}

test('describeSchemaType produces short prose, not JSON Schema', () => {
  assert.equal(describeSchemaType({ type: 'string' }), '文本')
  assert.equal(describeSchemaType({ type: 'integer' }), '整数')
  assert.equal(describeSchemaType({ type: 'boolean' }), '布尔值（true / false）')
  assert.equal(describeSchemaType({ type: ['number', 'null'] }), '数字 或 null')
  assert.equal(describeSchemaType({ type: 'string', enum: ['a', 'b'] }), '文本，可选值：a / b')
  assert.equal(describeSchemaType({ oneOf: [{ type: 'string' }, { type: 'null' }] }), '文本 或 null')
  assert.equal(describeSchemaType({ type: 'array', items: { type: 'string' } }), '列表（每项为文本）')
})

test('the tool catalog explains nested object and array fields in readable prose', () => {
  const catalog = renderToolCatalog([nestedTool])
  assert.match(catalog, /### 工具 timeline_tasks/)
  assert.match(catalog, /Patch tasks in one tree\./)
  assert.match(catalog, /`tasks`（必填，列表（每项为对象））：Batch of updates\./)
  assert.match(catalog, /每项是一个对象，字段如下：/)
  assert.match(catalog, /`id`（必填，文本）：Stable task ID\./)
  assert.match(catalog, /`parent`（可选，文本 或 null）：Omit for a new root; null moves it to root\./)
  assert.match(catalog, /`status`（可选，文本，可选值：pending \/ active \/ done）/)
  assert.match(catalog, /`done`（可选，列表（每项为数字））/)
  assert.doesNotMatch(catalog, /"properties"\s*:/)
})

test('zero-parameter and open-ended object tools are described without dumping schema JSON', () => {
  const noArgs = { name: 'list_agents', description: 'List agents.', parameters: { type: 'object', properties: {} } }
  const freeform = {
    name: 'workflow',
    description: 'Run a workflow.',
    parameters: {
      type: 'object',
      properties: {
        args: { type: 'object', additionalProperties: true, description: 'Workflow arguments.' },
      },
    },
  }
  const catalog = renderToolCatalog([noArgs, freeform])
  assert.match(catalog, /### 工具 list_agents[\s\S]*参数：\n- 无/)
  assert.match(catalog, /`args`（可选，对象）：Workflow arguments\.\n  - 可自由添加任意字段/)
})

test('renderMessages labels tool results with the name from earlier tool calls', () => {
  const messages = [
    { role: 'system', content: [{ type: 'text', text: 'System rules.' }] },
    { role: 'user', content: [{ type: 'text', text: 'List files.' }] },
    {
      role: 'assistant',
      content: [
        { type: 'text', text: 'I will list them.' },
        {
          type: 'tool-call',
          id: 'call-1',
          name: 'pwsh',
          arguments: '{"description":"List files","command":"Get-ChildItem"}',
        },
      ],
    },
    {
      role: 'tool',
      toolCallId: 'call-1',
      content: [{ type: 'text', text: 'README.md\npackage.json' }],
    },
    { role: 'user', content: [{ type: 'text', text: 'Now read README.' }] },
  ]
  const rendered = renderMessages(messages)
  assert.match(rendered, /### 系统消息\n\nSystem rules\./)
  assert.match(rendered, /### 用户消息\n\nList files\./)
  assert.match(rendered, /### 助手此前的回复\n\nI will list them\./)
  assert.match(rendered, /@@call pwsh\ndescription: List files\ncommand: Get-ChildItem\n@@end/)
  assert.match(rendered, /### 工具结果 · pwsh · 成功\n\nREADME\.md\npackage\.json/)

  const onlyResult = renderMessages(messages.slice(3, 4), messages)
  assert.match(onlyResult, /工具结果 · pwsh · 成功/)
  assert.ok(!onlyResult.includes('System rules.'))
})

test('failed tool results, images, files, developer changes and malformed historical args are represented safely', () => {
  const messages = [
    {
      role: 'assistant',
      content: [
        { type: 'tool-call', id: 'ok', name: 'read', arguments: '{"file_path":"README.md"}' },
        { type: 'tool-call', id: 'broken', name: 'write', arguments: 'not json' },
      ],
    },
    {
      role: 'tool',
      toolCallId: 'ok',
      isError: true,
      content: [
        { type: 'text', text: 'nope' },
        { type: 'image', attachment: { name: 'shot.png' } },
      ],
    },
    {
      role: 'developer',
      content: [
        { type: 'text', text: 'Tools changed.' },
        { type: 'tool-addition', toolName: 'new_tool' },
        { type: 'tool-removal', toolName: 'old_tool' },
      ],
    },
  ]
  const rendered = renderMessages(messages)
  assert.match(rendered, /@@call read\nfile_path: README\.md\n@@end/)
  assert.match(rendered, /此前调用过工具 write，其参数无法按手令格式还原/)
  assert.match(rendered, /工具结果 · read · 失败/)
  assert.match(rendered, /图片：shot\.png/)
  assert.match(rendered, /新增工具：new_tool/)
  assert.match(rendered, /移除工具：old_tool/)
})

test('full package includes protocol, tools and all messages; incremental package only includes suffix', () => {
  const tools = [nestedTool]
  const messages = [
    { role: 'system', content: [{ type: 'text', text: 'SYSTEM-MARKER' }] },
    { role: 'user', content: [{ type: 'text', text: 'USER-MARKER' }] },
    {
      role: 'assistant',
      content: [
        { type: 'tool-call', id: 'c1', name: 'timeline_tasks', arguments: '{"tasks":[{"id":"a"}]}' },
      ],
    },
    {
      role: 'tool',
      toolCallId: 'c1',
      content: [{ type: 'text', text: 'TOOL-RESULT-MARKER' }],
    },
    { role: 'user', content: [{ type: 'text', text: 'NEW-USER-MARKER' }] },
  ]

  const full = buildFullPrompt({ messages, tools })
  assert.match(full, /^# 能工智人 · 完整工作包/)
  assert.match(full, /## 回复协议：手令/)
  assert.match(full, /不要写 JSON|不要写 JSON/)
  assert.match(full, /@@call 工具名/)
  assert.match(full, /### 工具 timeline_tasks/)
  assert.match(full, /SYSTEM-MARKER/)
  assert.match(full, /USER-MARKER/)
  assert.match(full, /TOOL-RESULT-MARKER/)
  assert.match(full, /NEW-USER-MARKER/)
  assert.match(full, /## 现在轮到你/)
  assert.match(full, /不要输出 DeepSeek 的 DSML 标记/)
  assert.match(full, /只能用 `@@call` 手令调用工具/)
  assert.match(full, /严禁改用 DSML、XML、JSON/)

  const suffix = messages.slice(3, 4)
  const incremental = buildIncrementalPrompt({ messages, suffix, allMessages: messages })
  assert.match(incremental, /^# 能工智人 · 增量包/)
  assert.match(incremental, /TOOL-RESULT-MARKER/)
  assert.match(incremental, /工具结果 · timeline_tasks · 成功/)
  assert.match(incremental, /不允许任何其他工具调用格式/)
  assert.match(incremental, /必须使用手令/)
  assert.match(incremental, /DeepSeek DSML/)
  assert.match(incremental, /@@call 工具名\n字段: 值\n@@end/)
  assert.doesNotMatch(incremental, /SYSTEM-MARKER/)
  assert.doesNotMatch(incremental, /### 工具 timeline_tasks/)
  assert.doesNotMatch(incremental, /NEW-USER-MARKER/)
})

test('full package handles an empty conversation without crashing', () => {
  const full = buildFullPrompt({ messages: [], tools: [] })
  assert.match(full, /当前没有可用工具/)
  assert.match(full, /## 当前对话/)
  assert.match(full, /## 现在轮到你/)
})
