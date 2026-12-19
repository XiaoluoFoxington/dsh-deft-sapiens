import test from 'node:test'
import assert from 'node:assert/strict'
import {
  HandError,
  formatHandArguments,
  formatHandCall,
  parseHandResponse,
} from '../lib/protocol.js'

const writeTool = {
  name: 'write',
  parameters: {
    type: 'object',
    properties: {
      file_path: { type: 'string' },
      content: { type: 'string' },
    },
    required: ['file_path', 'content'],
  },
}

const patchTool = {
  name: 'apply_patch',
  parameters: {
    type: 'object',
    properties: {
      input: { type: 'string' },
      sandbox_permissions: { type: 'string', enum: ['workspace-write', 'danger-full-access'] },
      justification: { type: 'string' },
    },
    required: ['input'],
  },
}

const questionsTool = {
  name: 'ask_user_question',
  parameters: {
    type: 'object',
    properties: {
      questions: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            question: { type: 'string' },
            header: { type: 'string' },
            multiSelect: { type: 'boolean' },
            options: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  description: { type: 'string' },
                },
                required: ['label'],
              },
            },
          },
          required: ['question', 'header', 'options'],
        },
      },
    },
    required: ['questions'],
  },
}

const tasksTool = {
  name: 'timeline_tasks',
  parameters: {
    type: 'object',
    properties: {
      tree: { type: 'string' },
      tasks: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            parent: { oneOf: [{ type: 'string' }, { type: 'null' }] },
            status: { type: 'string', enum: ['pending', 'active', 'paused', 'blocked', 'done', 'retired'] },
            done: { type: 'array', items: { type: 'number' } },
            weight: { type: 'number' },
            note: { type: 'string' },
          },
          required: ['id', 'title'],
        },
      },
    },
    required: ['tasks'],
  },
}

const pwshTool = {
  name: 'pwsh',
  parameters: {
    type: 'object',
    properties: {
      description: { type: 'string' },
      command: { type: 'string' },
      timeoutMs: { type: 'number' },
      run_in_background: { type: 'boolean' },
      workdir: { type: 'string' },
    },
    required: ['description', 'command'],
  },
}

const allTools = [writeTool, patchTool, questionsTool, tasksTool, pwshTool]

test('plain text without call blocks is a final answer, including JSON-looking text', () => {
  const text = '完成了。\n\n{"answer": 42}\n'
  assert.deepEqual(parseHandResponse(text, allTools), { text: text.trim(), calls: [] })
})

test('parses single-line and multiline arguments without any escaping', () => {
  const content = [
    '# Hello',
    '',
    'Quotes: "double" and \'single\'; backslash: \\n stays backslash-n.',
    'Braces: { "not": "parsed" } and [1, 2, 3].',
    'Backticks: ```js',
    'const answer = 42',
    '```',
    'A line that looks like a marker:',
    '@@end',
    'An END line is avoided by using another label:',
    'END',
  ].join('\n')

  const input = [
    '我先写一个示例文件。',
    '',
    '@@call write',
    'file_path: notes/hello world.md',
    'content: <<DSH_EOF',
    ...content.split('\n'),
    'DSH_EOF',
    '@@end',
    '',
    '写完后再执行。',
  ].join('\n')

  const parsed = parseHandResponse(input, allTools)
  assert.deepEqual(parsed.calls, [{ name: 'write', args: { file_path: 'notes/hello world.md', content } }])
  assert.equal(parsed.text, '我先写一个示例文件。\n\n\n写完后再执行。')
})

test('accepts a common indent around heredoc content and strips only that common indent', () => {
  const input = [
    '@@call write',
    'file_path: demo.txt',
    'content: <<END',
    '    first',
    '      second',
    '',
    '    fourth',
    '    END',
    '@@end',
  ].join('\n')
  const parsed = parseHandResponse(input, allTools)
  assert.equal(parsed.calls[0].args.content, 'first\n  second\n\nfourth')
})

test('parses nested objects, lists, booleans, numbers, enums and null', () => {
  const input = [
    '@@call ask_user_question',
    'questions:',
    '  - question: 选哪种颜色？',
    '    header: 颜色',
    '    multiSelect: false',
    '    options:',
    '      - label: 蓝色',
    '        description: 冷静',
    '      - label: 红色',
    '        description: 热烈',
    '@@end',
    '',
    '@@call timeline_tasks',
    'tree: tree-1',
    'tasks:',
    '  - id: inspect',
    '    title: Inspect the workspace',
    '    parent: null',
    '    status: active',
    '    done:',
    '      - 1',
    '      - 3',
    '    weight: 2.5',
    '  - id: build',
    '    title: Build plugin',
    '    parent: inspect',
    '    note: <<END',
    '      第一行',
    '      second line "quoted"',
    '      END',
    '    status: pending',
    '@@end',
  ].join('\n')

  const parsed = parseHandResponse(input, allTools)
  assert.equal(parsed.text, '')
  assert.deepEqual(parsed.calls[0], {
    name: 'ask_user_question',
    args: {
      questions: [{
        question: '选哪种颜色？',
        header: '颜色',
        multiSelect: false,
        options: [
          { label: '蓝色', description: '冷静' },
          { label: '红色', description: '热烈' },
        ],
      }],
    },
  })
  assert.deepEqual(parsed.calls[1], {
    name: 'timeline_tasks',
    args: {
      tree: 'tree-1',
      tasks: [
        {
          id: 'inspect',
          title: 'Inspect the workspace',
          parent: null,
          status: 'active',
          done: [1, 3],
          weight: 2.5,
        },
        {
          id: 'build',
          title: 'Build plugin',
          parent: 'inspect',
          note: '第一行\nsecond line "quoted"',
          status: 'pending',
        },
      ],
    },
  })
})

test('coerces values according to the tool schema, not by guessing', () => {
  const schemaTool = {
    name: 'sample',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        integer: { type: 'integer' },
        number: { type: 'number' },
        flag: { type: 'boolean' },
        optional_parent: { oneOf: [{ type: 'string' }, { type: 'null' }] },
        empty_text: { type: 'string' },
        empty_list: { type: 'array', items: { type: 'string' } },
        empty_object: { type: 'object', properties: {} },
        nullable: { type: ['number', 'null'] },
        quoted_number: { type: 'number' },
        quoted_boolean: { type: 'boolean' },
        any: { additionalProperties: true, type: 'object' },
      },
    },
  }
  const input = [
    '@@call sample',
    'text: 123',
    'integer: 7',
    'number: -1.25e2',
    'flag: true',
    'optional_parent: null',
    'empty_text:',
    'empty_list: []',
    'empty_object: {}',
    'nullable: null',
    'quoted_number: "42"',
    'quoted_boolean: \'false\'',
    'any:',
    '  count: 3',
    '  enabled: true',
    '  label: hello',
    '@@end',
  ].join('\n')
  const { calls } = parseHandResponse(input, [schemaTool])
  assert.deepEqual(calls[0].args, {
    text: '123',
    integer: 7,
    number: -125,
    flag: true,
    optional_parent: null,
    empty_text: '',
    empty_list: [],
    empty_object: {},
    nullable: null,
    quoted_number: 42,
    quoted_boolean: false,
    any: { count: 3, enabled: true, label: 'hello' },
  })
})

test('a quoted string in a text field keeps its literal quote characters', () => {
  const input = '@@call pwsh\ndescription: "quoted description"\ncommand: echo hi\n@@end'
  const parsed = parseHandResponse(input, allTools)
  assert.equal(parsed.calls[0].args.description, '"quoted description"')
})

test('Markdown fenced examples are ignored as tool calls', () => {
  const input = [
    '说明如下：',
    '```text',
    '@@call pwsh',
    'description: example only',
    'command: echo should-not-run',
    '@@end',
    '```',
    '~~~~',
    '@@call pwsh',
    'description: example only',
    'command: echo should-not-run',
    '@@end',
    '~~~~',
    '以上是示例。',
  ].join('\n')
  const parsed = parseHandResponse(input, allTools)
  assert.deepEqual(parsed.calls, [])
  assert.ok(parsed.text.includes('@@call pwsh'))
})

test('a real call can contain Markdown fences and @@end inside raw heredoc content', () => {
  const input = [
    '@@call write',
    'file_path: docs/format.md',
    'content: <<END',
    '```text',
    '@@call pwsh',
    'description: this is only documentation',
    'command: echo hi',
    '@@end',
    '```',
    'END',
    '@@end',
  ].join('\n')
  const parsed = parseHandResponse(input, allTools)
  assert.equal(parsed.calls.length, 1)
  assert.ok(parsed.calls[0].args.content.includes('@@end'))
  assert.ok(parsed.calls[0].args.content.includes('```text'))
})

test('all reports actionable errors for protocol and schema mistakes', () => {
  const cases = [
    {
      name: 'unknown tool',
      input: '@@call nope\nx: 1\n@@end',
      pattern: /not|不在当前工具清单|nope/,
    },
    {
      name: 'missing required field',
      input: '@@call pwsh\ndescription: test\n@@end',
      pattern: /缺少必填字段 command|command/,
    },
    {
      name: 'unknown field',
      input: '@@call pwsh\ndescription: test\ncommand: dir\ntypo: true\n@@end',
      pattern: /不认识字段 typo/,
    },
    {
      name: 'wrong scalar type',
      input: '@@call pwsh\ndescription: test\ncommand: dir\ntimeoutMs: soon\n@@end',
      pattern: /timeoutMs.*数字/,
    },
    {
      name: 'invalid enum',
      input: '@@call apply_patch\ninput: patch\nsandbox_permissions: root\n@@end',
      pattern: /sandbox_permissions.*workspace-write/,
    },
    {
      name: 'duplicate field',
      input: '@@call pwsh\ndescription: one\ndescription: two\ncommand: dir\n@@end',
      pattern: /重复/,
    },
    {
      name: 'missing end marker',
      input: '@@call pwsh\ndescription: test\ncommand: dir',
      pattern: /缺少 @@end/,
    },
    {
      name: 'missing heredoc terminator',
      input: '@@call write\nfile_path: a\ncontent: <<END\nhello',
      pattern: /结束标记 END|缺少 @@end/,
    },
    {
      name: 'stray end',
      input: 'hello\n@@end',
      pattern: /多出来的 @@end/,
    },
    {
      name: 'bad indentation',
      input: '@@call pwsh\ndescription: test\ncommand: dir\n  extra: 1\n@@end',
      pattern: /缩进/,
    },
    {
      name: 'inline list is rejected with guidance',
      input: '@@call ask_user_question\nquestions: [a, b]\n@@end',
      pattern: /需要.*列表|对象/,
    },
    {
      name: 'empty response',
      input: '  \n ',
      pattern: /回复是空的/,
    },
  ]

  for (const item of cases) {
    assert.throws(
      () => parseHandResponse(item.input, allTools),
      (error) => error instanceof HandError && item.pattern.test(error.message),
      item.name,
    )
  }
})

test('a bad second call rejects the whole paste before any tool can execute', () => {
  const input = [
    '@@call pwsh',
    'description: valid',
    'command: echo hi',
    '@@end',
    '@@call pwsh',
    'description: missing command',
    '@@end',
  ].join('\n')
  assert.throws(() => parseHandResponse(input, allTools), /缺少必填字段 command/)
})

test('formatting and parsing round-trip complex arguments without JSON escaping', () => {
  const args = {
    path: '项目 notes/hello world.md',
    content: 'line 1 "with quotes" and \\backslash\\\n  line 2 with indent\nEND\n```\n@@call fake\n@@end\n',
    leading: '  keep spaces  ',
    empty: '',
    marker_like: '<<END',
    brackets: '[]',
    braces: '{}',
    nested: {
      flag: true,
      off: false,
      nothing: null,
      count: -12.5,
      list: ['one', 'two\nlines', '', 3, false, null, { deep: 'yes' }],
      empty_list: [],
      empty_object: {},
    },
  }
  const input = formatHandCall('custom', args)
  assert.ok(!input.includes('{"'))
  const schema = {
    name: 'custom',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string' },
        content: { type: 'string' },
        leading: { type: 'string' },
        empty: { type: 'string' },
        marker_like: { type: 'string' },
        brackets: { type: 'string' },
        braces: { type: 'string' },
        nested: {
          type: 'object',
          properties: {
            flag: { type: 'boolean' },
            off: { type: 'boolean' },
            nothing: { type: 'null' },
            count: { type: 'number' },
            list: { type: 'array', items: {} },
            empty_list: { type: 'array', items: {} },
            empty_object: { type: 'object' },
          },
        },
      },
    },
  }
  const parsed = parseHandResponse(input, [schema])
  assert.deepEqual(parsed.calls, [{ name: 'custom', args }])
  assert.equal(formatHandArguments(args), input.split('\n').slice(1, -1).join('\n'))
})

test('empty argument objects and zero-argument tools work', () => {
  const tool = { name: 'no_args', parameters: { type: 'object', properties: {} } }
  assert.deepEqual(parseHandResponse('@@call no_args\n@@end', [tool]).calls, [{ name: 'no_args', args: {} }])
})

test('blank object and list fields use their explicit schema types when no children follow', () => {
  const tool = {
    name: 'blank_fields',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        list: { type: 'array', items: { type: 'string' } },
        object: { type: 'object', properties: { optional: { type: 'string' } } },
      },
    },
  }
  const parsed = parseHandResponse('@@call blank_fields\ntext:\nlist:\nobject:\n@@end', [tool])
  assert.deepEqual(parsed.calls[0].args, { text: '', list: [], object: {} })
})

test('special object keys become own data properties and never pollute prototypes', () => {
  const tool = {
    name: 'freeform',
    parameters: {
      type: 'object',
      properties: {
        args: { type: 'object', additionalProperties: true },
      },
    },
  }
  const input = [
    '@@call freeform',
    'args:',
    '  __proto__:',
    '    polluted: true',
    '  constructor: still just data',
    '  normal: yes',
    '@@end',
  ].join('\n')
  const parsed = parseHandResponse(input, [tool])
  const args = parsed.calls[0].args.args
  assert.equal(Object.prototype.polluted, undefined)
  assert.equal(Object.hasOwn(args, '__proto__'), true)
  assert.deepEqual(args.__proto__, { polluted: true })
  assert.equal(args.constructor, 'still just data')
  assert.equal(args.normal, 'yes')
  assert.equal(JSON.stringify(args).includes('"__proto__"'), true)
})

test('nested lists and list items that start with a dash alone round-trip', () => {
  const tool = {
    name: 'matrix',
    parameters: {
      type: 'object',
      properties: {
        rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
        records: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              meta: { type: 'object', properties: { ok: { type: 'boolean' } } },
            },
          },
        },
      },
    },
  }
  const args = {
    rows: [['a', 'b'], ['c', 'd']],
    records: [{ name: 'one', meta: { ok: true } }, { name: 'two', meta: { ok: false } }],
  }
  const parsed = parseHandResponse(formatHandCall('matrix', args), [tool])
  assert.deepEqual(parsed.calls[0].args, args)
})

test('a list item mapping keeps its column offset even when the first line has trailing spaces', () => {
  const input = [
    '@@call ask_user_question',
    'questions:',
    '  -   question: 选哪种颜色？   ',
    '      header: 颜色',
    '      options:',
    '        - label: 蓝色',
    '      multiSelect: true',
    '@@end',
  ].join('\n')
  const parsed = parseHandResponse(input, [questionsTool])
  assert.equal(parsed.calls[0].args.questions[0].question, '选哪种颜色？')
  assert.equal(parsed.calls[0].args.questions[0].multiSelect, true)
})

test('a heredoc terminator indentation sets the dedent width and flush-left preserves leading spaces', () => {
  const schema = [{ name: 'note', parameters: { type: 'object', properties: { text: { type: 'string' } } } }]
  const indented = [
    '@@call note',
    'text: <<END',
    '    first',
    '      second',
    '    END',
    '@@end',
  ].join('\n')
  assert.equal(parseHandResponse(indented, schema).calls[0].args.text, 'first\n  second')
  const flush = [
    '@@call note',
    'text: <<END',
    '  first',
    '    second',
    'END',
    '@@end',
  ].join('\n')
  assert.equal(parseHandResponse(flush, schema).calls[0].args.text, '  first\n    second')
})
