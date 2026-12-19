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
