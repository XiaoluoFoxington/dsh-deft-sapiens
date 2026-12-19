/**
 * The "hand card" protocol used by 能工智人.
 *
 * A tool call is plain text:
 *
 *   @@call tool_name
 *   field: a single-line value
 *   multiline: <<END
 *   raw text, no escaping
 *   END
 *   @@end
 *
 * Nested objects use indentation, arrays use "-" items, and multiline strings
 * use labelled heredocs. Values are coerced using the tool's own JSON Schema
 * only after the whole message parses, so the web model never has to write
 * JSON escapes. JSON is still what DSH receives internally.
 */

const BLOCK_OPEN = '\uE000DSH_BLOCK_'
const BLOCK_CLOSE = '\uE001'
let blockSequence = 0

/** A user-correctable protocol or argument error. */
export class HandError extends Error {
  constructor(message, code = 'INVALID_HAND', line) {
    super(message)
    this.name = 'HandError'
    this.code = code
    if (line !== undefined) this.line = line
  }
}

function fail(message, code = 'INVALID_HAND', line) {
  throw new HandError(line === undefined ? message : `第 ${line} 行：${message}`, code, line)
}

function normalizeNewlines(text) {
  return text.replace(/\r\n?/g, '\n')
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key)
}

function setOwn(object, key, value) {
  Object.defineProperty(object, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  })
}

function trimEndSpace(text) {
  return text.replace(/[ \t]+$/, '')
}

/**
 * Return the heredoc label when this line opens a labelled multiline value,
 * either as `key: <<LABEL` (optionally prefixed by `- `) or `- <<LABEL`.
 */
function heredocLabelOfLine(line) {
  const sequenceScalar = /^[ \t]*-[ \t]+<<([A-Za-z_][A-Za-z0-9_]*)[ \t]*$/.exec(line)
  if (sequenceScalar !== null) return sequenceScalar[1]
  const mapping = /^[ \t]*(?:-[ \t]+)?[^:\n]+:[ \t]*<<([A-Za-z_][A-Za-z0-9_]*)[ \t]*$/.exec(line)
  return mapping === null ? undefined : mapping[1]
}

function fenceOpen(line) {
  const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
  if (match === null) return undefined
  // A backtick fence's info string may not contain another backtick.
  if (match[1][0] === '`' && match[2].includes('`')) return undefined
  return { char: match[1][0], length: match[1].length }
}

function fenceCloses(line, fence) {
  const match = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)
  return match !== null && match[1][0] === fence.char && match[1].length >= fence.length
}

/** Replace fenced Markdown regions with spaces while keeping string offsets. */
function maskFencedCode(text) {
  let fence
  return text.split('\n').map((line) => {
    if (fence !== undefined) {
      if (fenceCloses(line, fence)) fence = undefined
      return ' '.repeat(line.length)
    }
    const opened = fenceOpen(line)
    if (opened !== undefined) {
      fence = opened
      return ' '.repeat(line.length)
    }
    return line
  }).join('\n')
}

// DeepSeek's native tool-call marker. Raw output uses the fullwidth-bar form
// (<｜DSML｜function_calls>), while the public web chat renders/copies a spaced
// form such as "< | | DSML | | calls>". Both are recognized for detection.
const DSML_TAG_SOURCE = String.raw`<\s*\/?\s*[|｜]\s*(?:[|｜]\s*)?DSML\s*[|｜]\s*(?:[|｜]\s*)?(?:function_calls|tool_calls|calls|invoke|parameter)\b[^>]*>`
const NATIVE_TOOL_TAG_SOURCE = String.raw`<\s*\/?\s*(?:tool_calls?|function_calls?)\b`
const SPECIAL_TOOL_TOKEN_SOURCE = String.raw`<[|｜][^<>\n]{0,60}(?:DSML|tool|function)[^<>\n]{0,30}[|｜]>`

/**
 * Describe why a reply that contained no hand cards still looks like a native
 * tool call. Returning null means it is ordinary final-answer prose.
 *
 * Native markup is never executed: the hand-card protocol stays the only
 * accepted format. Rejecting it loudly prevents a fallback DSML reply from
 * being shown as an ordinary (and nonsensical) final answer.
 */
function nativeToolMarkupProblem(text) {
  const masked = maskFencedCode(text)
  const dsml = new RegExp(DSML_TAG_SOURCE, 'i')
  const outsideDsml = dsml.test(masked)
  const anywhereDsml = dsml.test(text)
  if (outsideDsml) {
    return {
      code: 'UNSUPPORTED_TOOL_MARKUP',
      message: '检测到 DeepSeek 的 DSML 原生工具调用标记，而不是 @@call 手令；DSH 没有执行任何工具。请点网页上的“重试”，或让网页 AI 改用 @@call 手令格式重新回答。',
    }
  }
  if (anywhereDsml) {
    return {
      code: 'FENCED_DSML',
      message: '检测到被 Markdown 代码围栏包住的 DSML 工具调用；DSH 没有执行任何工具。请让网页 AI 改用 @@call 手令格式，并去掉代码围栏后重新回答。',
    }
  }
  const native = new RegExp(NATIVE_TOOL_TAG_SOURCE, 'i')
  const special = new RegExp(SPECIAL_TOOL_TOKEN_SOURCE, 'i')
  if (native.test(masked) || special.test(masked)) {
    return {
      code: 'UNSUPPORTED_TOOL_MARKUP',
      message: '检测到 XML / 特殊标记形式的原生工具调用，而不是 @@call 手令；DSH 没有执行任何工具。请让网页 AI 改用 @@call 手令格式重新回答。',
    }
  }
  return null
}

/**
 * Split a pasted reply into prose, call headers, and raw call bodies.
 * Call markers inside Markdown fences are ignored as examples.
 */
function extractCallBlocks(input) {
  const text = normalizeNewlines(input)
  const lines = text.split('\n')
  const outside = []
  const blocks = []
  let fence
  let block
  let heredoc

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const lineNo = i + 1
    const trimmed = line.trim()

    if (block !== undefined) {
      if (heredoc !== undefined) {
        block.body.push({ text: line, lineNo })
        if (trimmed === heredoc) heredoc = undefined
        continue
      }
      if (trimmed === '@@end') {
        block.closingLine = lineNo
        blocks.push(block)
        block = undefined
        continue
      }
      if (/^@@call(?:[ \t]|$)/.test(trimmed)) {
        fail(`上一个手令（第 ${block.headerLine} 行）还没写 @@end，就遇到了新的 @@call`, 'UNCLOSED_CALL', lineNo)
      }
      const label = heredocLabelOfLine(line)
      block.body.push({ text: line, lineNo })
      if (label !== undefined) heredoc = label
      continue
    }

    if (fence !== undefined) {
      outside.push(line)
      if (fenceCloses(line, fence)) fence = undefined
      continue
    }

    const openedFence = fenceOpen(line)
    if (openedFence !== undefined) {
      fence = openedFence
      outside.push(line)
      continue
    }

    if (/^@@call(?:[ \t]|$)/.test(trimmed)) {
      const header = /^@@call[ \t]+(\S+)[ \t]*$/.exec(trimmed)
      if (header === null) fail('手令开头应写成 `@@call 工具名`，工具名不能有空格', 'BAD_CALL_HEADER', lineNo)
      block = { name: header[1], headerLine: lineNo, body: [] }
      continue
    }
    if (/^@@end(?:[ \t]|$)/.test(trimmed)) {
      fail('多出来的 @@end：它前面没有对应的 @@call', 'STRAY_END', lineNo)
    }
    outside.push(line)
  }

  if (block !== undefined) {
    if (heredoc !== undefined) {
      fail(`多行文本的结束标记 ${heredoc} 没有找到`, 'UNCLOSED_HEREDOC', block.headerLine)
    }
    fail(`手令 ${block.name} 缺少 @@end 结束行`, 'UNCLOSED_CALL', block.headerLine)
  }

  return { outside: outside.join('\n'), blocks }
}

/**
 * Replace heredoc bodies with opaque single-line placeholders before the
 * indentation parser runs. This is what keeps raw multiline content out of
 * the structural grammar.
 */
function preprocessBody(body) {
  const logical = []
  const contents = new Map()
  const lines = body.map(entry => entry.text)
  const lineNumbers = body.map(entry => entry.lineNo)

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const label = heredocLabelOfLine(line)
    if (label === undefined) {
      logical.push({ raw: line, lineNo: lineNumbers[i] })
      continue
    }
    let end = i + 1
    while (end < lines.length && lines[end].trim() !== label) end++
    if (end >= lines.length) {
      fail(`多行文本的结束标记 ${label} 没有找到`, 'UNCLOSED_HEREDOC', lineNumbers[i])
    }

    const captured = lines.slice(i + 1, end)
    // The closing marker's indentation is the block indentation. Models may
    // indent a heredoc together with its key; a flush-left terminator means
    // "take every content character literally", including leading spaces and
    // tabs. Blank lines lose only their whitespace.
    const closingIndent = /^[ \t]*/.exec(lines[end])[0].length
    const content = captured
      .map((contentLine) => {
        if (contentLine.trim() === '') return ''
        const leading = /^[ \t]*/.exec(contentLine)[0].length
        return contentLine.slice(Math.min(closingIndent, leading))
      })
      .join('\n')
    const placeholder = `${BLOCK_OPEN}${++blockSequence}${BLOCK_CLOSE}`
    contents.set(placeholder, content)

    const markerAt = line.lastIndexOf('<<' + label)
    const replaced = line.slice(0, markerAt) + placeholder
    logical.push({ raw: replaced, lineNo: lineNumbers[i] })
    i = end
  }

  return { logical, contents }
}

const MAPPING_LINE = /^([^:\n]+?):(?:[ \t]+(.*))?$/

function isSequenceText(text) {
  return text === '-' || text.startsWith('- ')
}

function mappingTextFor(text) {
  return isSequenceText(text) ? text.slice(1).trimStart() : text
}

class IndentParser {
  constructor(logical, contents) {
    this.lines = []
    for (const entry of logical) {
      const raw = entry.raw.replace(/[ \t]+$/, '')
      if (raw.trim() === '') continue
      const expanded = raw.replace(/\t/g, '  ')
      const indent = /^ */.exec(expanded)[0].length
      this.lines.push({ indent, text: trimEndSpace(expanded.slice(indent)), lineNo: entry.lineNo })
    }
    this.contents = contents
  }

  error(index, message, code = 'BAD_HAND_BODY') {
    const line = this.lines[index]?.lineNo
    fail(message, code, line)
  }

  parseInline(raw, lineNo) {
    if (this.contents.has(raw)) return { kind: 'block', value: this.contents.get(raw), lineNo }
    if (raw === '[]') return { kind: 'seq', value: [], lineNo }
    if (raw === '{}') return { kind: 'map', value: new Map(), lineNo }
    return { kind: 'scalar', value: raw, lineNo }
  }

  parseNode(start, indent) {
    if (start >= this.lines.length) this.error(start - 1, '这里需要缩进的字段或列表项')
    const first = this.lines[start]
    if (first.indent !== indent) this.error(start, '缩进不一致')
    return isSequenceText(first.text) ? this.parseSequence(start, indent) : this.parseMapping(start, indent)
  }

  parseMapping(start, indent) {
    let i = start
    const value = new Map()
    let firstLine
    while (i < this.lines.length) {
      const line = this.lines[i]
      if (line.indent < indent) break
      if (line.indent > indent) {
        this.error(i, '这一行的缩进比同一层字段多；请检查缩进，或把较长的多行文本写进 <<END 块')
      }
      if (isSequenceText(line.text)) {
        this.error(i, '这里需要 `字段: 值`，不能直接写列表项，除非该字段的值是列表')
      }
      const match = MAPPING_LINE.exec(line.text)
      if (match === null) {
        this.error(i, '无法识别这一行。字段应写成 `字段名: 值`；如果它是多行文本，请用 <<END 和 END 包住')
      }
      const key = match[1].trim()
      if (key === '') this.error(i, '字段名不能为空')
      if (value.has(key)) this.error(i, `字段 ${key} 重复出现`)
      firstLine ??= line.lineNo
      const rest = trimEndSpace(match[2] ?? '')

      if (rest !== '') {
        value.set(key, this.parseInline(rest, line.lineNo))
        i += 1
        continue
      }

      if (i + 1 < this.lines.length && this.lines[i + 1].indent > indent) {
        const childIndent = this.lines[i + 1].indent
        const [child, next] = this.parseNode(i + 1, childIndent)
        value.set(key, child)
        i = next
      } else {
        value.set(key, { kind: 'empty', lineNo: line.lineNo })
        i += 1
      }
    }
    return [{ kind: 'map', value, lineNo: firstLine ?? this.lines[start]?.lineNo }, i]
  }

  parseSequence(start, indent) {
    let i = start
    const items = []
    while (i < this.lines.length) {
      const line = this.lines[i]
      if (line.indent < indent) break
      if (line.indent > indent) this.error(i, '列表项的缩进不一致')
      if (!isSequenceText(line.text)) break
      const afterDash = line.text.slice(2)
      const strippedAfterDash = afterDash.trimStart()
      const rest = line.text === '-' ? '' : trimEndSpace(strippedAfterDash)

      if (rest === '') {
        if (i + 1 < this.lines.length && this.lines[i + 1].indent > indent) {
          const [child, next] = this.parseNode(i + 1, this.lines[i + 1].indent)
          items.push(child)
          i = next
        } else {
          items.push({ kind: 'empty', lineNo: line.lineNo })
          i += 1
        }
        continue
      }

      if (MAPPING_LINE.test(rest)) {
        const keyIndent = indent + 2 + (afterDash.length - strippedAfterDash.length)
        let end = i + 1
        while (end < this.lines.length && this.lines[end].indent > indent) end += 1
        const itemLines = [
          ...this.lines.slice(i + 1, end),
        ]
        // The first field sits after "- ". Rebuild a virtual mapping whose
        // first field and continuation fields share keyIndent.
        const virtual = [{ indent: keyIndent, text: rest, lineNo: line.lineNo }, ...itemLines]
        const sub = new IndentParser([], this.contents)
        sub.lines = virtual
        const [child, next] = sub.parseNode(0, keyIndent)
        if (next !== virtual.length) {
          const remaining = virtual[next]
          fail('列表项的后续字段应与第一个字段对齐（每级缩进 2 个空格）', 'BAD_INDENT', remaining.lineNo)
        }
        items.push(child)
        i = end
        continue
      }

      items.push(this.parseInline(rest, line.lineNo))
      i += 1
    }
    return [{ kind: 'seq', value: items, lineNo: this.lines[start]?.lineNo }, i]
  }
}

function formatPath(path) {
  return path === '' ? '参数' : `参数 ${path}`
}

function pathKey(base, key) {
  return base === '' ? key : `${base}.${key}`
}

function pathIndex(base, index) {
  return `${base}[${index}]`
}

function stripOuterQuotes(value) {
  if (value.length >= 2 && (value[0] === '"' || value[0] === "'") && value.at(-1) === value[0]) {
    return value.slice(1, -1)
  }
  return value
}

const NUMBER_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/

function naturalScalar(value) {
  if (value === 'true') return true
  if (value === 'false') return false
  if (value === 'null' || value === '~') return null
  if (NUMBER_PATTERN.test(value)) {
    const number = Number(value)
    if (Number.isFinite(number)) return number
  }
  return value
}

function naturalize(raw, path) {
  switch (raw.kind) {
    case 'block': return raw.value
    case 'scalar': return naturalScalar(raw.value)
    case 'empty': return ''
    case 'seq': return raw.value.map((item, index) => naturalize(item, pathIndex(path, index)))
    case 'map': {
      const result = {}
      for (const [key, item] of raw.value) setOwn(result, key, naturalize(item, pathKey(path, key)))
      return result
    }
    default: fail(`${formatPath(path)} 的值无法识别`)
  }
}

function valueKind(raw) {
  if (raw.kind === 'map') return 'object'
  if (raw.kind === 'seq') return 'array'
  if (raw.kind === 'block') return 'string'
  if (raw.kind === 'empty') return 'empty'
  if (raw.value === 'null' || raw.value === '~') return 'null'
  if (raw.value === 'true' || raw.value === 'false') return 'boolean'
  if (NUMBER_PATTERN.test(stripOuterQuotes(raw.value))) return 'number'
  return 'string'
}

function schemasFor(schema, kind) {
  const branches = schema.oneOf ?? schema.anyOf
  if (Array.isArray(branches)) {
    return branches.map((branch, order) => ({ branch, order }))
      .sort((a, b) => schemaScore(b.branch, kind) - schemaScore(a.branch, kind) || a.order - b.order)
      .map(entry => entry.branch)
  }
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type]
    return types.map(type => ({ ...schema, type })).sort((a, b) => schemaScore(b, kind) - schemaScore(a, kind))
  }
  if (schema.properties !== undefined || hasOwn(schema, 'additionalProperties')) {
    return [{ ...schema, type: 'object' }]
  }
  if (schema.items !== undefined || schema.prefixItems !== undefined) return [{ ...schema, type: 'array' }]
  return [schema]
}

function schemaScore(schema, kind) {
  if (!isObject(schema)) return 0
  const types = schema.type === undefined ? [] : (Array.isArray(schema.type) ? schema.type : [schema.type])
  const normalized = kind === 'number' ? 'number' : kind
  if (types.includes(normalized)) return 10
  if (normalized === 'number' && types.includes('integer')) return 10
  if (kind === 'empty') return 2
  if (types.length === 0 && (schema.properties !== undefined || schema.items !== undefined)) return 4
  return 0
}

function finalizeValue(raw, schema, path, toolName) {
  if (schema === true || schema === undefined || schema === null) return naturalize(raw, path)
  if (schema === false) fail(`手令 ${toolName}：${formatPath(path)} 不允许提供值`)
  if (!isObject(schema)) fail(`手令 ${toolName}：工具参数定义无效（${formatPath(path)}）`)

  if (Array.isArray(schema.oneOf) || Array.isArray(schema.anyOf)) {
    const kind = valueKind(raw)
    let lastError
    for (const branch of schemasFor(schema, kind)) {
      try {
        return finalizeValue(raw, branch, path, toolName)
      } catch (error) {
        if (!(error instanceof HandError)) throw error
        lastError = error
      }
    }
    if (lastError !== undefined) throw lastError
  }

  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type]
    if (types.length > 1) {
      const kind = valueKind(raw)
      let lastError
      for (const type of [...types].sort((a, b) => schemaScore({ type: b }, kind) - schemaScore({ type: a }, kind))) {
        try {
          return finalizeValue(raw, { ...schema, type }, path, toolName)
        } catch (error) {
          if (!(error instanceof HandError)) throw error
          lastError = error
        }
      }
      throw lastError
    }
  }

  let type = schema.type
  if (type === undefined) {
    if (schema.properties !== undefined || hasOwn(schema, 'additionalProperties')) type = 'object'
    else if (schema.items !== undefined || schema.prefixItems !== undefined) type = 'array'
  }

  let result
  switch (type) {
    case 'object': {
      if (raw.kind === 'empty') {
        result = {}
        const required = Array.isArray(schema.required) ? schema.required : []
        if (required.length > 0) {
          fail(`手令 ${toolName}：缺少必填字段 ${required.map(key => pathKey(path, String(key))).join('、')}`)
        }
        break
      }
      if (raw.kind !== 'map') fail(`手令 ${toolName}：${formatPath(path)} 需要一个对象（用缩进的 \`字段: 值\` 写子项）`)
      const properties = isObject(schema.properties) ? schema.properties : undefined
      const required = Array.isArray(schema.required) ? schema.required : []
      for (const key of required) {
        if (!raw.value.has(key)) fail(`手令 ${toolName}：缺少必填字段 ${pathKey(path, String(key))}`)
      }
      result = {}
      for (const [key, child] of raw.value) {
        const childPath = pathKey(path, key)
        if (properties !== undefined && hasOwn(properties, key)) {
          setOwn(result, key, finalizeValue(child, properties[key], childPath, toolName))
          continue
        }
        if (schema.additionalProperties === true) {
          setOwn(result, key, naturalize(child, childPath))
          continue
        }
        if (isObject(schema.additionalProperties)) {
          setOwn(result, key, finalizeValue(child, schema.additionalProperties, childPath, toolName))
          continue
        }
        if (properties !== undefined || schema.additionalProperties === false) {
          const names = properties === undefined ? '' : `；可用字段：${Object.keys(properties).join('、')}`
          fail(`手令 ${toolName}：不认识字段 ${childPath}${names}`)
        }
        setOwn(result, key, naturalize(child, childPath))
      }
      break
    }
    case 'array': {
      if (raw.kind === 'empty') {
        result = []
        break
      }
      if (raw.kind !== 'seq') fail(`手令 ${toolName}：${formatPath(path)} 需要一个列表（每项单独一行，以 "- " 开头）`)
      const prefixItems = Array.isArray(schema.prefixItems) ? schema.prefixItems : undefined
      result = raw.value.map((item, index) => {
        const itemSchema = prefixItems?.[index] ?? schema.items
        return finalizeValue(item, itemSchema, pathIndex(path, index), toolName)
      })
      break
    }
    case 'string': {
      if (raw.kind === 'map' || raw.kind === 'seq') {
        fail(`手令 ${toolName}：${formatPath(path)} 需要文本；多行文本请用 <<END 和 END 包住`)
      }
      result = raw.kind === 'block' ? raw.value : raw.kind === 'empty' ? '' : raw.value
      break
    }
    case 'integer':
    case 'number': {
      if (raw.kind !== 'scalar') fail(`手令 ${toolName}：${formatPath(path)} 需要一个数字`)
      const literal = stripOuterQuotes(raw.value)
      if (!NUMBER_PATTERN.test(literal)) {
        fail(`手令 ${toolName}：${formatPath(path)} 需要${type === 'integer' ? '整数' : '数字'}，实际是 ${raw.value}`)
      }
      const number = Number(literal)
      if (!Number.isFinite(number)) fail(`手令 ${toolName}：${formatPath(path)} 不是有效数字`)
      if (type === 'integer' && !Number.isSafeInteger(number)) {
        fail(`手令 ${toolName}：${formatPath(path)} 需要安全范围内的整数`)
      }
      result = number
      break
    }
    case 'boolean': {
      if (raw.kind !== 'scalar') fail(`手令 ${toolName}：${formatPath(path)} 需要 true 或 false`)
      const literal = stripOuterQuotes(raw.value)
      if (literal !== 'true' && literal !== 'false') {
        fail(`手令 ${toolName}：${formatPath(path)} 需要 true 或 false，实际是 ${raw.value}`)
      }
      result = literal === 'true'
      break
    }
    case 'null': {
      if (raw.kind === 'empty' || (raw.kind === 'scalar' && (raw.value === 'null' || raw.value === '~'))) {
        result = null
        break
      }
      fail(`手令 ${toolName}：${formatPath(path)} 只能写 null`)
      break
    }
    case undefined: {
      result = naturalize(raw, path)
      break
    }
    default:
      fail(`手令 ${toolName}：工具参数定义使用了不支持的 JSON Schema 类型 ${String(type)}`)
  }

  if (Array.isArray(schema.enum)) {
    if (!schema.enum.some(candidate => Object.is(candidate, result))) {
      fail(`手令 ${toolName}：${formatPath(path)} 必须是以下之一：${schema.enum.join(' / ')}；实际是 ${String(result)}`)
    }
  }
  if (hasOwn(schema, 'const') && !Object.is(schema.const, result)) {
    fail(`手令 ${toolName}：${formatPath(path)} 必须是 ${String(schema.const)}`)
  }
  return result
}

/**
 * Parse one hand card body into tool arguments using the tool's own schema.
 */
function parseCallBody(name, body, tool) {
  const { logical, contents } = preprocessBody(body)
  const parser = new IndentParser(logical, contents)
  if (parser.lines.length === 0) {
    const schema = tool.parameters
    if (schema && Array.isArray(schema.required) && schema.required.length > 0) {
      fail(`手令 ${name}：缺少必填字段 ${schema.required.join('、')}`)
    }
    return {}
  }
  const rootIndent = parser.lines[0].indent
  if (isSequenceText(parser.lines[0].text)) {
    fail(`手令 ${name}：参数应写成 \`字段: 值\`，最外层不能直接写列表项`, 'BAD_HAND_BODY', parser.lines[0].lineNo)
  }
  const [raw, next] = parser.parseNode(0, rootIndent)
  if (next !== parser.lines.length) {
    fail('参数内容的缩进不一致；请让同一层字段对齐', 'BAD_INDENT', parser.lines[next].lineNo)
  }
  const args = finalizeValue(raw, tool.parameters ?? { type: 'object' }, '', name)
  if (!isObject(args)) fail(`手令 ${name}：最外层参数必须是一个对象`)
  return args
}

/**
 * Parse a pasted web-AI reply.
 *
 * @param {string} input raw reply
 * @param {readonly {name: string, parameters?: object}[]} tools active tool definitions
 * @returns {{text: string, calls: {name: string, args: object}[]}}
 */
export function parseHandResponse(input, tools = []) {
  if (typeof input !== 'string') fail('粘贴的回复必须是文本')
  const normalized = normalizeNewlines(input)
  const extracted = extractCallBlocks(normalized)
  const text = extracted.outside.trim()
  if (extracted.blocks.length === 0) {
    const markup = nativeToolMarkupProblem(normalized)
    if (markup !== null) fail(markup.message, markup.code)
    if (text === '') fail('回复是空的。请把网页 AI 的完整最终回复或手令粘贴回来。', 'EMPTY_RESPONSE')
    return { text, calls: [] }
  }

  const byName = new Map(tools.map(tool => [tool.name, tool]))
  const calls = []
  for (const block of extracted.blocks) {
    const tool = byName.get(block.name)
    if (tool === undefined) {
      const available = tools.map(entry => entry.name)
      const hint = available.length === 0
        ? '当前没有可用工具'
        : `当前可用工具：${available.slice(0, 40).join('、')}${available.length > 40 ? '…' : ''}`
      fail(`手令 ${block.name}（第 ${block.headerLine} 行）不在当前工具清单里。${hint}`, 'UNKNOWN_TOOL', block.headerLine)
    }
    const args = parseCallBody(block.name, block.body, tool)
    calls.push({ name: block.name, args })
  }
  return { text, calls }
}

/* ------------------------------------------------------------------------- */
/* Formatting historical tool arguments back into the same no-JSON protocol.  */
/* ------------------------------------------------------------------------- */

/** True when a string needs a heredoc instead of a single plain line. */
function needsBlock(value) {
  if (typeof value === 'string') return value === '' || value.includes('\n') || value.includes('\r')
    || value.trim() !== value || value === '[]' || value === '{}' || /^<<[A-Za-z_][A-Za-z0-9_]*$/.test(value)
  return false
}

function chooseLabel(content) {
  const lines = new Set(content.split('\n').map(line => line.trim()))
  if (!lines.has('END')) return 'END'
  for (let i = 0; i < 50; i++) {
    const label = i === 0 ? 'DSH_END' : `DSH_END_${i}`
    if (!lines.has(label)) return label
  }
  return `DSH_END_${Date.now()}`
}

function formatBlock(content) {
  const label = chooseLabel(content)
  const lines = [`<<${label}`]
  if (content !== '') lines.push(...content.replace(/\r\n?/g, '\n').split('\n'))
  lines.push(label)
  return lines
}

function formatSingleValue(value, indent) {
  if (typeof value === 'string') {
    if (!needsBlock(value)) return [value]
    return formatBlock(value)
  }
  if (value === null) return ['null']
  if (typeof value === 'number' || typeof value === 'boolean') return [String(value)]
  return [String(value)]
}

function formatMappingLines(object, indent, lines) {
  const pad = ' '.repeat(indent)
  for (const [key, value] of Object.entries(object)) {
    if (value !== null && typeof value === 'object') {
      if (Array.isArray(value)) {
        if (value.length === 0) {
          lines.push(`${pad}${key}: []`)
        } else {
          lines.push(`${pad}${key}:`)
          formatSequenceLines(value, indent + 2, lines)
        }
      } else if (Object.keys(value).length === 0) {
        lines.push(`${pad}${key}: {}`)
      } else {
        lines.push(`${pad}${key}:`)
        formatMappingLines(value, indent + 2, lines)
      }
      continue
    }
    if (typeof value === 'string' && !needsBlock(value)) {
      lines.push(`${pad}${key}: ${value}`)
      continue
    }
    const block = formatSingleValue(value, pad)
    lines.push(`${pad}${key}: ${block[0]}`)
    for (let i = 1; i < block.length; i++) lines.push(block[i])
  }
}

function formatSequenceLines(items, indent, lines) {
  const pad = ' '.repeat(indent)
  for (const item of items) {
    if (Array.isArray(item)) {
      if (item.length === 0) {
        lines.push(`${pad}- []`)
      } else {
        lines.push(`${pad}-`)
        formatSequenceLines(item, indent + 2, lines)
      }
      continue
    }
    if (item !== null && typeof item === 'object') {
      const nested = []
      formatMappingLines(item, indent + 2, nested)
      if (nested.length === 0) {
        lines.push(`${pad}- {}`)
      } else {
        lines.push(`${pad}- ${nested[0].slice(indent + 2)}`)
        lines.push(...nested.slice(1))
      }
      continue
    }
    if (typeof item === 'string' && needsBlock(item)) {
      const [opener, ...rest] = formatBlock(item)
      lines.push(`${pad}- ${opener.trimStart()}`)
      lines.push(...rest)
      continue
    }
    const single = formatSingleValue(item, pad)
    lines.push(`${pad}- ${single[0]}`)
    for (const more of single.slice(1)) lines.push(pad + more)
  }
}

/**
 * Render tool arguments as a hand-card body. Used when an older assistant
 * tool call is replayed in a full prompt for a new web conversation.
 */
export function formatHandArguments(args) {
  if (!isObject(args)) return ''
  const lines = []
  formatMappingLines(args, 0, lines)
  return lines.join('\n')
}

/** Render one complete `@@call` card for history display. */
export function formatHandCall(name, args) {
  const body = formatHandArguments(args)
  return body === ''
    ? `@@call ${name}\n@@end`
    : `@@call ${name}\n${body}\n@@end`
}
