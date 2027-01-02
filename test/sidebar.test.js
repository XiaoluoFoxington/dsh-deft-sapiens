import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import vm from 'node:vm'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = readFileSync(join(root, 'client.js'), 'utf8')

function loadClient() {
  let loaded
  const React = {
    Fragment: Symbol('Fragment'),
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: value => [value, () => {}],
    useEffect: () => {},
    useCallback: fn => fn,
    useMemo: fn => fn(),
    useRef: value => ({ current: value }),
  }
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(definition) { loaded = definition },
      },
      sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
    },
    document: { activeElement: null },
    navigator: {},
    TextEncoder,
    URL,
    fetch: async () => { throw new Error('no network in this test') },
    EventSource: undefined,
  }
  sandbox.window.window = sandbox.window
  vm.runInNewContext(source, sandbox, { filename: 'client.js' })
  assert.ok(loaded, 'module loader received a definition')
  return loaded.factory(id => {
    assert.equal(id, 'react')
    return React
  })
}

test('Client apply registers the sidebar tab, title, guide entry, and header trigger', () => {
  const plugin = loadClient()
  assert.deepEqual([...plugin.inject].sort(), ['locale', 'sidebarRight', 'sidebarRightTabs', 'slots'].sort())

  const types = []
  const slots = []
  const injects = []
  const opened = []
  const dictionaries = []
  const disposers = []
  const ctx = {
    effect(fn, label) {
      const dispose = fn()
      if (typeof dispose === 'function') disposers.push(dispose)
      return dispose
    },
    locale: {
      register(ns, dicts) { dictionaries.push({ ns, dicts }); return () => {} },
      bind() { return key => key },
    },
    slots: {
      inject(key, callback) { injects.push(key); return callback() },
      register(options, component) { slots.push({ options, component }); return () => {} },
    },
    sidebarRightTabs: {
      register(definition) { types.push(definition); return () => {} },
    },
    sidebarRight: {
      openTab(kind, options) { opened.push({ kind, options }) },
    },
  }
  plugin.apply(ctx)

  assert.equal(types.length, 1)
  assert.equal(types[0].id, 'dsh-plugin-deft-sapiens')
  assert.equal(types[0].kind, 'nengong')
  assert.equal(types[0].priority, 'extension')
  assert.equal(types[0].title(), 'title')
  assert.equal(types[0].guide.length, 1)
  assert.equal(types[0].guide[0].id, 'nengong')
  assert.equal(typeof types[0].guide[0].title(), 'string')
  assert.equal(typeof types[0].guide[0].description(), 'string')
  assert.equal(typeof types[0].guide[0].icon, 'function')

  assert.deepEqual(injects, [
    'sidebar.right.pane.tab',
    'sidebar.right.pane.tab.title',
    'conversation.session.header.utilities',
  ])
  const names = slots.map(entry => entry.options.name)
  assert.deepEqual(names, injects)

  const body = slots[0]
  assert.equal(body.options.key, 'dsh-plugin-deft-sapiens')
  assert.equal(typeof body.component, 'function')
  assert.equal(body.options.locale, 'nengong')
  // The tab body receives an onAutoOpen that reveals a hidden sidebar.
  assert.equal(typeof body.options.inject, 'function')
  const t = key => key
  const empty = body.component({ sessionId: 'session-a', t })
  const emptyText = JSON.stringify(empty)
  assert.match(emptyText, /nengong-empty/)
  assert.match(emptyText, /emptyLead/)

  const title = slots[1]
  assert.equal(title.options.key, 'dsh-plugin-deft-sapiens')
  assert.equal(typeof title.component, 'function')
  const titleNode = title.component()
  assert.ok(titleNode, 'title renders a node')

  const header = slots[2]
  assert.equal(header.options.id, 'nengong')
  assert.equal(typeof header.options.inject, 'function')
  const injected = header.options.inject()
  injected.onOpen()
  assert.deepEqual(opened, [{ kind: 'nengong', options: undefined }])

  const headerNode = header.component({ onOpen: injected.onOpen, t: key => key })
  assert.ok(headerNode, 'header trigger renders a node')
  assert.equal(typeof injected.onAutoOpen, 'function')

  assert.equal(dictionaries.length, 1)
  assert.equal(dictionaries[0].ns, 'nengong')
  assert.deepEqual(Object.keys(dictionaries[0].dicts).sort(), ['en', 'zh'])
  assert.equal(dictionaries[0].dicts.zh.openPanel, '打开能工智人面板')

  // Teardown functions are handed back to the plugin effect system.
  for (const dispose of disposers) dispose()
})

test('onAutoOpen reveals a hidden sidebar and leaves an open one alone', () => {
  const plugin = loadClient()
  const types = []
  const slots = []
  const opened = []
  const state = { expanded: false }
  const ctx = {
    effect: fn => fn(),
    locale: { register: () => () => {}, bind: () => key => key },
    slots: {
      inject: (_key, callback) => callback(),
      register: (options, component) => { slots.push({ options, component }); return () => {} },
    },
    sidebarRightTabs: { register: definition => { types.push(definition); return () => {} } },
    sidebarRight: {
      openTab(kind) { opened.push(kind) },
      isExpanded() { return state.expanded },
    },
  }
  plugin.apply(ctx)

  // The body stays mounted through collapse so auto features work while hidden.
  assert.equal(types[0].keepMounted, true)

  const capture = slots.find(entry => typeof entry.options.inject === 'function')
  assert.ok(capture, 'a slot exposes an injector')
  const injected = capture.options.inject()

  // Hidden: reveals the panel.
  state.expanded = false
  opened.length = 0
  injected.onAutoOpen()
  assert.deepEqual(opened, ['nengong'])

  // Already open: nothing changes.
  state.expanded = true
  opened.length = 0
  injected.onAutoOpen()
  assert.deepEqual(opened, [])
})

test('Client apply degrades quietly when sidebar services are unavailable', () => {
  const plugin = loadClient()
  const ctx = {
    effect: fn => fn(),
    locale: { register: () => () => {}, bind: () => key => key },
    slots: { inject: () => { throw new Error('should not be reached') }, register: () => () => {} },
  }
  assert.doesNotThrow(() => plugin.apply(ctx))
  assert.doesNotThrow(() => plugin.apply({ ...ctx, slots: { inject: () => () => {}, register: () => () => {} } }))
  assert.doesNotThrow(() => plugin.apply({
    ...ctx,
    slots: { inject: () => () => {}, register: () => () => {} },
    sidebarRight: { openTab: () => {} },
  }))
})
