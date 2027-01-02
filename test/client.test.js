import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = readFileSync(join(root, 'client.js'), 'utf8')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

function readDict(name, nextName) {
  const pattern = new RegExp(`const ${name} = (\\{[\\s\\S]*?\\n    \\})\\n\\n    const ${nextName}`)
  const match = pattern.exec(source)
  assert.ok(match, `${name} dictionary found`)
  return Function(`"use strict"; return (${match[1]})`)()
}

const zh = readDict('zh', 'en')
const en = readDict('en', 'CSS')

test('the Client module id matches the installed package name', () => {
  const match = /window\.__ModuleLoader__\.load\(\{\s*id:\s*'([^']+)'/.exec(source)
  assert.ok(match)
  assert.equal(match[1], pkg.name)
  assert.equal(pkg.exports['./client'], './client.js')
  assert.equal(pkg.dsh.client.platform, 'web')
})

test('Chinese and English Client dictionaries have the same keys', () => {
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort())
  for (const [key, value] of Object.entries(zh)) {
    assert.equal(typeof value, 'string', `zh.${key}`)
    assert.notEqual(value.trim(), '', `zh.${key} is non-empty`)
  }
  for (const [key, value] of Object.entries(en)) {
    assert.equal(typeof value, 'string', `en.${key}`)
    assert.notEqual(value.trim(), '', `en.${key} is non-empty`)
  }
})

test('every literal translation key used by the Client exists in both dictionaries', () => {
  const used = new Set()
  for (const match of source.matchAll(/\bt\('([^']+)'/g)) used.add(match[1])
  const summaries = /function errorSummaryKey[\s\S]*?\n    \}/.exec(source)
  assert.ok(summaries)
  for (const match of summaries[0].matchAll(/return '(errSummary[A-Za-z]+)'/g)) used.add(match[1])
  for (const key of used) {
    assert.equal(Object.hasOwn(zh, key), true, `zh has key ${key}`)
    assert.equal(Object.hasOwn(en, key), true, `en has key ${key}`)
  }
  assert.ok(used.has('errSummaryArgs'))
  assert.ok(used.has('errSummaryFormat'))
  assert.ok(used.has('errSummaryUnknownTool'))
})

test('the Client uses only the allowed module-table import and theme-var colour styling', () => {
  const requires = [...source.matchAll(/\brequire\('([^']+)'\)/g)].map(match => match[1])
  assert.deepEqual(requires, ['react'])
  assert.doesNotMatch(source, /@deepseek-ai\/dsh-client-ui-primitives/)
  // Colors must come from DSH alias tokens (color-mix and transparent are
  // composition operations on those tokens; there are no hex/rgb literals).
  const cssMatch = /const CSS = `([\s\S]*?)`\n/.exec(source)
  assert.ok(cssMatch)
  const css = cssMatch[1]
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/)
  assert.match(css, /var\(--dsw-alias-brand-primary\)/)
  assert.match(css, /var\(--dsw-alias-state-error-primary\)/)
  assert.match(css, /@media \(max-width: 640px\)/)
})

test('the reply box exposes paste, clear, undo, and plain-text actions', () => {
  for (const marker of [
    'data-nengong-paste',
    'data-nengong-clear',
    'data-nengong-undo-clear',
    'data-nengong-send-plain',
    'data-nengong-reply-hint',
  ]) {
    assert.match(source, new RegExp(marker), `Client contains ${marker}`)
  }
  assert.match(source, /navigator\.clipboard\?\.readText/)
  assert.match(source, /mode = 'plain'/)
  assert.equal(zh.paste, '粘贴')
  assert.equal(zh.clear, '清空')
  assert.equal(zh.plainSend, '按普通文本发送')
  assert.equal(en.plainSend, 'Send as plain text')
  assert.match(zh.replyHintNative, /按普通文本发送/)
})

test('the panel registers as a right-sidebar tab with a guide entry and header trigger', () => {
  for (const marker of [
    "name: 'sidebar.right.pane.tab',",
    "name: 'sidebar.right.pane.tab.title',",
    "name: 'conversation.session.header.utilities',",
    'sidebarRightTabs.register',
    "priority: 'extension'",
    'guide: [{',
    'data-nengong-open',
  ]) {
    assert.ok(source.includes(marker), `Client contains ${marker}`)
  }
  // The old composer dock registration is gone in favor of the sidebar seat.
  assert.doesNotMatch(source, /conversation\.input\.dock/)
  assert.equal(zh.openPanel.length > 0, true)
  assert.equal(en.openPanel.length > 0, true)
})

test('the local reply scan distinguishes hand cards, fenced calls, and native markup', () => {
  const scanSource = /const NATIVE_MARKUP[\s\S]*?\n    function scanHandReply[\s\S]*?\n    \}/.exec(source)
  assert.ok(scanSource)
  assert.match(scanSource[0], /fencedCalls/)
  assert.match(scanSource[0], /@@call/)
  assert.match(scanSource[0], /200_000/)

  const start = source.indexOf('const NATIVE_MARKUP')
  const end = source.indexOf('function errorReportForWebAi')
  assert.ok(start > 0 && end > start)
  const scanHandReply = Function(`${source.slice(start, end)}\nreturn scanHandReply`)()

  assert.deepEqual(scanHandReply('前言\n@@call pwsh\ncommand: dir\n@@end').calls, ['pwsh'])
  const fenced = scanHandReply('```text\n@@call pwsh\ncommand: dir\n@@end\n```')
  assert.deepEqual(fenced.calls, [])
  assert.equal(fenced.fencedCalls, 1)
  assert.equal(scanHandReply('< | | DSML | | calls>\n正文\n</ | | DSML | | calls>').native, true)
  assert.equal(scanHandReply('普通正文，只提到 DSML 这个词').native, false)
  assert.equal(scanHandReply('x'.repeat(200_001)).tooLong, true)
})

test('the panel keeps both automation settings at the bottom and persists them', () => {
  // Evidence markers for the bottom settings strip and its two preferences.
  for (const marker of [
    'data-nengong-settings',
    "AUTO_COPY_KEY = 'nengong:autoCopy'",
    "AUTO_EXPAND_KEY = 'nengong:autoExpand'",
    'usePanelSettings',
    'AutomationSettings',
    'keepMounted: true',
    'onAutoOpen',
  ]) {
    assert.ok(source.includes(marker), `Client contains ${marker}`)
  }
  // Both panel states render the shared settings strip after their main content.
  const occurrences = [...source.matchAll(/h\(AutomationSettings, \{ key: 'settings'/g)]
  assert.equal(occurrences.length, 2, 'settings strip renders in both states')
  // The strip is pinned to the bottom of the scrolling panel.
  assert.match(source, /\.nengong-settings \{[^}]*margin-top: auto;/)
  // The two labels and defaults are localized and default to on.
  assert.equal(zh.settingAutoCopy, '自动复制提示词')
  assert.equal(zh.settingAutoExpand, '自动展开侧边栏')
  assert.equal(en.settingAutoCopy, 'Auto-copy prompt')
  assert.equal(en.settingAutoExpand, 'Auto-expand sidebar')
})
