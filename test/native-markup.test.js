import test from 'node:test'
import assert from 'node:assert/strict'
import { HandError, parseHandResponse } from '../lib/protocol.js'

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

// Exact shape from the user's DeepSeek web screenshot: the web UI renders the
// fullwidth DSML markers with spaces around the bars.
const SPACED_DSML = [
  '< | | DSML | | calls>',
  '< | | DSML | | invoke name="pwsh">',
  '< | | DSML | | parameter name="description" string="true">List project root and recent changes</ | | DSML | | parameter>',
  "< | | DSML | | parameter name=\"command\" string=\"true\">Get-ChildItem -Force; Write-Output '--- git ---'; git status -sb; git log --oneline -8</ | | DSML | | parameter>",
  '</ | | DSML | | invoke>',
  '</ | | DSML | | calls>',
].join('\n')

const RAW_DSML = [
  '<｜DSML｜function_calls>',
  '<｜DSML｜invoke name="pwsh">',
  '<｜DSML｜parameter name="description" string="true">List files</｜DSML｜parameter>',
  '<｜DSML｜parameter name="command" string="true">Get-ChildItem</｜DSML｜parameter>',
  '</｜DSML｜invoke>',
  '</｜DSML｜function_calls>',
].join('\n')

const throwsMarkup = (input, code, pattern) => {
  assert.throws(
    () => parseHandResponse(input, tools),
    error => error instanceof HandError && error.code === code && pattern.test(error.message),
  )
}

test('the spaced DSML shape from the screenshot is rejected, never returned as final text', () => {
  throwsMarkup(SPACED_DSML, 'UNSUPPORTED_TOOL_MARKUP', /DSML.*没有执行任何工具.*重试/)
})

test('raw fullwidth DSML tool_calls, calls and invoke markers are rejected too', () => {
  throwsMarkup(RAW_DSML, 'UNSUPPORTED_TOOL_MARKUP', /DSML.*@@call/)
  throwsMarkup('<｜DSML｜tool_calls>\n<｜DSML｜invoke name="pwsh">\n</｜DSML｜invoke>\n</｜DSML｜tool_calls>',
    'UNSUPPORTED_TOOL_MARKUP', /DSML/)
  throwsMarkup('< | | DSML | | invoke name="pwsh">', 'UNSUPPORTED_TOOL_MARKUP', /DSML/)
})

test('DSML inside a Markdown fence is still not treated as ordinary final text', () => {
  throwsMarkup('```text\n' + SPACED_DSML + '\n```', 'FENCED_DSML', /代码围栏.*DSML/)
  throwsMarkup('说明：\n~~~\n' + RAW_DSML + '\n~~~', 'FENCED_DSML', /DSML/)
})

test('common XML and special-token native tool calls are rejected with guidance', () => {
  throwsMarkup('<tool_call>{"name":"pwsh","arguments":{"command":"dir"}}</tool_call>',
    'UNSUPPORTED_TOOL_MARKUP', /XML|特殊标记.*@@call/)
  throwsMarkup('<function_calls>\n<invoke name="pwsh"></invoke>\n</function_calls>',
    'UNSUPPORTED_TOOL_MARKUP', /原生工具调用/)
  throwsMarkup('<｜tool▁calls▁begin｜>pwsh<｜tool▁calls▁end｜>',
    'UNSUPPORTED_TOOL_MARKUP', /原生工具调用/)
})

test('ordinary prose that mentions DSML or shows generic XML inside a fence is still a final answer', () => {
  const prose = '这次网页模型偶发输出了 DSML 标记；点击重试后恢复了 @@call 手令格式。'
  assert.deepEqual(parseHandResponse(prose, tools), { text: prose, calls: [] })
  const fencedXml = '示例：\n```xml\n<tool_call>example only</tool_call>\n```\n它只是说明。'
  assert.deepEqual(parseHandResponse(fencedXml, tools), { text: fencedXml.trim(), calls: [] })
})

test('a real hand-card call still takes precedence over native-markup detection', () => {
  const input = '@@call pwsh\ndescription: test\ncommand: dir\n@@end\n\n说明里提到 DSML。'
  const parsed = parseHandResponse(input, tools)
  assert.equal(parsed.calls.length, 1)
  assert.equal(parsed.calls[0].args.command, 'dir')
})
