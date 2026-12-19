/**
 * Human-readable prompt assembly for 能工智人.
 *
 * Tool definitions are rendered from their schemas as short prose rather than
 * JSON. The first package contains everything; later packages in the same web
 * conversation contain only what is new after the previous request.
 */

import { formatHandCall } from './protocol.js'

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function oneLine(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim()
}

function schemaLiteral(value) {
  if (typeof value === 'string') return value === '' ? '（空文本）' : value
  return String(value)
}

function typeName(type) {
  switch (type) {
    case 'string': return '文本'
    case 'number': return '数字'
    case 'integer': return '整数'
    case 'boolean': return '布尔值（true / false）'
    case 'null': return 'null'
    case 'array': return '列表'
    case 'object': return '对象'
    default: return String(type ?? '任意值')
  }
}

/**
 * Describe one parameter type without dumping a JSON Schema.
 */
export function describeSchemaType(schema) {
  if (schema === true || schema === undefined || schema === null) return '任意值'
  if (!isObject(schema)) return '任意值'

  let result
  const variants = Array.isArray(schema.oneOf) ? schema.oneOf : (Array.isArray(schema.anyOf) ? schema.anyOf : undefined)
  if (variants !== undefined && variants.length > 0) {
    const labels = []
    for (const variant of variants) {
      const label = describeSchemaType(variant)
      if (!labels.includes(label)) labels.push(label)
    }
    result = labels.join(' 或 ')
  } else if (Array.isArray(schema.type)) {
    result = [...new Set(schema.type.map(typeName))].join(' 或 ')
  } else if (schema.type !== undefined) {
    result = typeName(schema.type)
    if (schema.type === 'array' && schema.items !== undefined) {
      const item = describeSchemaType(schema.items)
      if (item !== '任意值') result = `列表（每项为${item}）`
    }
  } else if (schema.properties !== undefined) {
    result = '对象'
  } else if (schema.items !== undefined) {
    result = '列表'
  } else {
    result = '任意值'
  }

  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    result += `，可选值：${schema.enum.map(schemaLiteral).join(' / ')}`
  } else if (Object.prototype.hasOwnProperty.call(schema, 'const')) {
    result += `，固定值：${schemaLiteral(schema.const)}`
  }
  return result
}

function renderObjectFields(schema, indent, lines) {
  if (!isObject(schema)) return
  const properties = isObject(schema.properties) ? schema.properties : undefined
  const required = new Set(Array.isArray(schema.required) ? schema.required : [])
  const pad = ' '.repeat(indent)

  if (properties === undefined) {
    if (schema.additionalProperties === true) {
      lines.push(`${pad}- 可自由添加任意字段（值可为文本、数字、布尔、列表或对象）`)
    } else if (isObject(schema.additionalProperties)) {
      lines.push(`${pad}- 任意字段名；每个值都是：${describeSchemaType(schema.additionalProperties)}`)
      renderObjectFields(schema.additionalProperties, indent + 2, lines)
    }
    return
  }

  for (const [name, property] of Object.entries(properties)) {
    if (!isObject(property)) continue
    const label = describeSchemaType(property)
    const description = oneLine(property.description)
    lines.push(
      `${pad}- \`${name}\`（${required.has(name) ? '必填' : '可选'}，${label}）`
      + (description === '' ? '' : `：${description}`),
    )
    const hasChildObject = isObject(property.properties) && Object.keys(property.properties).length > 0
    if (hasChildObject) {
      lines.push(`${pad}  - 对象的字段：`)
      renderObjectFields(property, indent + 4, lines)
    }
    if (property.type === 'object' && !hasChildObject) {
      if (property.additionalProperties === true) {
        lines.push(`${pad}  - 可自由添加任意字段（值可为文本、数字、布尔、列表或对象）`)
      } else if (isObject(property.additionalProperties)) {
        lines.push(`${pad}  - 字段名任意；每个值都是：${describeSchemaType(property.additionalProperties)}`)
        renderObjectFields(property.additionalProperties, indent + 4, lines)
      }
    }
    if (property.type === 'array' && isObject(property.items)) {
      const itemProps = isObject(property.items.properties) ? property.items.properties : undefined
      if (itemProps !== undefined && Object.keys(itemProps).length > 0) {
        lines.push(`${pad}  - 每项是一个对象，字段如下：`)
        renderObjectFields(property.items, indent + 4, lines)
      } else if (property.items.additionalProperties === true) {
        lines.push(`${pad}  - 每项可以是任意对象`)
      }
    }
  }
  if (properties !== undefined && Object.keys(properties).length > 0) {
    if (schema.additionalProperties === true) lines.push(`${pad}- 另外也可以附加工具定义之外的字段`)
    else if (isObject(schema.additionalProperties)) {
      lines.push(`${pad}- 另外也可以附加其他字段；每个值都是：${describeSchemaType(schema.additionalProperties)}`)
    }
  }
}

/**
 * Render the active tools as prose parameter docs.
 */
export function renderToolCatalog(tools) {
  if (!Array.isArray(tools) || tools.length === 0) return '（当前没有可用工具；只能直接给出最终回答）'
  const blocks = []
  for (const tool of tools) {
    const name = String(tool.name ?? '')
    const description = String(tool.description ?? '').trim() || '（没有工具说明）'
    const lines = [`### 工具 ${name}`, description, '参数：']
    const parameters = isObject(tool.parameters)
      ? tool.parameters
      : { type: 'object', properties: {} }
    if (isObject(parameters.properties) && Object.keys(parameters.properties).length > 0) {
      renderObjectFields(parameters, 0, lines)
    } else if (parameters.additionalProperties === true) {
      lines.push('- 可以自由传入任意字段（值可为文本、数字、布尔、列表或对象）')
    } else {
      lines.push('- 无')
    }
    blocks.push(lines.join('\n'))
  }
  return blocks.join('\n\n')
}

function textFromContent(content) {
  if (!Array.isArray(content)) return ''
  const pieces = []
  for (const block of content) {
    if (block === null || typeof block !== 'object') continue
    if (block.type === 'text') {
      if (block.text !== '') pieces.push(block.text)
    } else if (block.type === 'image') {
      const name = block.attachment?.name ?? block.attachment?.id ?? '未命名图片'
      pieces.push(`[图片：${name}。这里只有文字，网页 AI 看不到图片内容。]`)
    } else if (block.type === 'file') {
      const name = block.attachment?.name ?? block.attachment?.id ?? '未命名文件'
      pieces.push(`[文件：${name}。完整文件内容未复制到这里，可由工具读取。]`)
    }
  }
  return pieces.join('\n\n')
}

function toolCallNames(messages) {
  const names = new Map()
  for (const message of messages) {
    if (message?.role !== 'assistant' || !Array.isArray(message.content)) continue
    for (const block of message.content) {
      if (block?.type === 'tool-call') names.set(block.id, block.name)
    }
  }
  return names
}

function renderAssistantMessage(message) {
  const lines = ['### 助手此前的回复']
  const text = textFromContent(message.content)
  if (text !== '') lines.push(text)
  for (const block of message.content ?? []) {
    if (block?.type !== 'tool-call') continue
    let args
    try {
      args = JSON.parse(block.arguments)
    } catch {
      args = undefined
    }
    if (isObject(args)) {
      lines.push(formatHandCall(block.name, args))
    } else {
      lines.push(`（此前调用过工具 ${block.name}，其参数无法按手令格式还原。）`)
    }
  }
  if (lines.length === 1) lines.push('（无正文）')
  return lines.join('\n\n')
}

function renderMessage(message, names) {
  const role = message?.role
  if (role === 'system') {
    const text = textFromContent(message.content)
    return `### 系统消息\n\n${text === '' ? '（无正文）' : text}`
  }
  if (role === 'user') {
    const text = textFromContent(message.content)
    return `### 用户消息\n\n${text === '' ? '（无正文）' : text}`
  }
  if (role === 'developer') {
    const lines = ['### 工具清单更新']
    const text = textFromContent(message.content)
    if (text !== '') lines.push(text)
    for (const block of message.content ?? []) {
      if (block?.type === 'tool-addition') lines.push(`- 新增工具：${block.toolName}`)
      if (block?.type === 'tool-removal') lines.push(`- 移除工具：${block.toolName}`)
    }
    if (lines.length === 1) lines.push('（无正文）')
    return lines.join('\n\n')
  }
  if (role === 'assistant') return renderAssistantMessage(message)
  if (role === 'tool') {
    const name = names.get(message.toolCallId) ?? '未知工具'
    const status = message.isError ? '失败' : '成功'
    const text = textFromContent(message.content)
    return `### 工具结果 · ${name} · ${status}\n\n${text === '' ? '（无文本输出）' : text}`
  }
  const text = textFromContent(message?.content)
  return `### 其他消息\n\n${text === '' ? '（无正文）' : text}`
}

/**
 * Render a list of durable messages as prose sections.
 */
export function renderMessages(messages, allMessages = messages) {
  const names = toolCallNames(allMessages)
  return messages.map(message => renderMessage(message, names)).join('\n\n---\n\n')
}

const PROTOCOL_BODY = [
  '## 回复协议：手令',
  '',
  '你通过在回复里写「手令」调用工具。DSH 会真正执行这些工具，然后把结果发回给你。',
  '',
  '- 要调用工具：直接输出至少一个手令块。每个块调用一个工具；一次可以写多个块。**实际回复中的手令不要包在 Markdown 代码围栏里。**',
  '- 一个手令块这样写：',
  '',
  '```text',
  '@@call 工具名',
  '字段名: 值',
  '@@end',
  '```',
  '',
  '- 上面的代码围栏只用于展示格式；真正回复时不要写 ```，直接写 @@call 块。',
  '- **不要写 JSON**，参数也不需要引号或转义。单行值直接写在冒号后；值里的引号、反斜杠、花括号、方括号、冒号、#、反引号都原样写。',
  '- **只能用 `@@call` 手令调用工具。** 不要输出 DeepSeek 的 DSML 标记、OpenAI `tool_calls`、XML/HTML 函数标签、JSON 函数调用或任何其他原生工具格式；即使某个工具名看起来很熟悉，也必须写成手令。',
  '- 多行文本用 `<<END` 开始，换行后原样写，再用单独一行 `END` 结束。结束标记可以顶格，也可以和字段一起缩进；它缩进几个字符，DSH 就从每行开头去掉几个字符。字段顶格时请让 `END` 也顶格，以保留正文自己的缩进。',
  '',
  '```text',
  '@@call write',
  'file_path: notes/demo.md',
  'content: <<END',
  '# 标题',
  '包含 "引号"、反斜杠 \\n、{大括号}、`反引号`，都可以直接写。',
  'END',
  '@@end',
  '```',
  '',
  '- 如果正文里恰好有一行就是结束标记 `END`，换一个不冲突的全大写标记，例如开头写 `content: <<DSH_EOF`，结尾写 `DSH_EOF`。',
  '- 对象用缩进的子字段，列表用 `- ` 开头的行；每级缩进 2 个空格：',
  '',
  '```text',
  '@@call ask_user_question',
  'questions:',
  '  - question: 选哪种颜色？',
  '    header: 颜色',
  '    options:',
  '      - label: 蓝色',
  '        description: 冷静',
  '      - label: 红色',
  '        description: 热烈',
  '    multiSelect: false',
  '@@end',
  '```',
  '',
  '- 空列表写 `[]`，空对象写 `{}`。列表的每一项单独一行；列表项是对象时，后续字段与第一个字段对齐。',
  '- 按下面工具说明里的类型取值：文本不用加引号；数字写 `42` 或 `1.5`；布尔写 `true` / `false`；可空字段写 `null`。文本字段即使内容是 `123` 也仍是文本。',
  '- 普通说明和最终回答直接写正文，不需要手令块。只要回复里有合法手令，DSH 就会先执行工具，而不是把它当成最终回答。',
  '- 如果手令有格式或字段错误，DSH 不会执行任何工具，而会把错误显示给用户，让用户转告你修正。',
].join('\n')

const CLOSING_INSTRUCTION = [
  '## 现在轮到你',
  '',
  '请直接输出本轮回复。需要调用工具就写 `@@call … @@end` 手令块（可以同时写多个）；严禁改用 DSML、XML、JSON 或其他工具标记。如果任务已经完成，就只写最终回答正文，不要带手令块。',
].join('\n')

/**
 * Build the complete first-copy package for a conversation.
 */
export function buildFullPrompt({ messages, tools }) {
  return [
    '# 能工智人 · 完整工作包',
    '',
    '你现在接手一个由 DeepSeek Harness（DSH）管理的会话。你当前在网页 AI 的对话里工作，看不到 DSH 的工具接口；但你可以用下面这套纯文本「手令」让 DSH 替你执行真正的工具。请像正常使用工具的编程助手一样完成任务。',
    '',
    PROTOCOL_BODY,
    '',
    '## 当前可用工具',
    '',
    renderToolCatalog(tools),
    '',
    '## 当前对话',
    '',
    renderMessages(messages),
    '',
    CLOSING_INSTRUCTION,
    '',
  ].join('\n')
}

const INCREMENTAL_REMINDER = [
  '**只能使用 `@@call` 手令，不允许任何其他工具调用格式**（尤其不要用 DeepSeek DSML、OpenAI `tool_calls`、XML/HTML 工具标签或 JSON 函数调用）。',
  '',
  '需要调用工具时，直接输出下面的块（实际回复中**不要**在块外加代码围栏）：',
  '',
  '@@call 工具名',
  '字段: 值',
  '@@end',
  '',
  '- 对象用缩进，列表每项以 `- ` 开头，多行文本用 `<<END` / `END` 原样块。',
  '- 需要工具就继续写手令块；任务完成就只写最终回答正文，不要写任何工具标记。',
].join('\n')

/**
 * Build the next-copy package for the same web conversation. The web model
 * already has the full system prompt, tool definitions, and older messages;
 * only messages after the last accepted request are included.
 */
export function buildIncrementalPrompt({ messages, suffix, allMessages = messages }) {
  return [
    '# 能工智人 · 增量包',
    '',
    '继续同一个网页对话里的 DSH 任务。你之前已经收到完整工作包、工具清单和更早的对话；这里只附上上一轮之后的新增内容。请沿用原来的规则和工具说明，不要重新索要它们。',
    '',
    '## 上一轮之后的新增内容',
    '',
    renderMessages(suffix, allMessages),
    '',
    '## 下一步：必须使用手令',
    '',
    INCREMENTAL_REMINDER,
    '',
  ].join('\n')
}
