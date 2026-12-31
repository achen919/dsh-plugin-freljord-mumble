import assert from 'node:assert/strict'
import test from 'node:test'

import { apply } from '../index.js'
import {
  DEFAULT_CONFIG,
  PHRASES,
  STYLE_SENTINEL,
  buildStylePrompt,
  decorateStream,
  decorateUserMessages,
  findSentenceBreaks,
  normalizeConfig,
  readConfig,
  rollPhrase,
  shouldDecorateOutput,
} from '../lib/core.js'

const ON = { inputChance: 1, outputChance: 1 }

function userMessage(text, overrides = {}) {
  return {
    id: 'u1',
    role: 'user',
    source: { kind: 'user' },
    content: [{ type: 'text', text }],
    ...overrides,
  }
}

function optionsWithStyle(overrides = {}) {
  return {
    sessionId: 'session-1',
    messages: [
      { role: 'system', content: [{ type: 'text', text: buildStylePrompt() }] },
      { role: 'user', content: [{ type: 'text', text: '帮我看看' }] },
    ],
    ...overrides,
  }
}

async function collect(iterable) {
  const chunks = []
  for await (const chunk of iterable) chunks.push(chunk)
  return chunks
}

function sequenceRandom(values) {
  let index = 0
  return () => values[Math.min(index++, values.length - 1)]
}

// Small mirror of the block rules that matter here: order follows first sight,
// later deltas fill the same index, and block-end may carry the final text.
function assemble(chunks) {
  const order = []
  const blocks = new Map()
  const ensure = (index, type = 'text') => {
    if (!blocks.has(index)) {
      order.push(index)
      blocks.set(index, { type, text: '' })
    }
    return blocks.get(index)
  }
  for (const chunk of chunks) {
    if (chunk.type === 'block-start') {
      ensure(chunk.index, chunk.blockType || 'text')
    } else if (chunk.type === 'text-delta') {
      ensure(chunk.index).text += chunk.text
    } else if (chunk.type === 'block-end') {
      const block = ensure(chunk.index, chunk.block?.type)
      if (typeof chunk.block?.text === 'string') block.text = chunk.block.text
    }
  }
  return order.map(index => blocks.get(index))
}

test('the five originals and eight sourced extras are present', () => {
  const originals = [
    '急急如律令，妈咪呗呗哄',
    '我呜哩耶嘿哈撒给，我是废废以废废',
    '库其玛其以给给玛其以给给',
    '冷崩冷崩一冷崩',
    '那个哗愣嘎嘣嗡了一嗡',
  ]
  assert.equal(PHRASES.length, 13)
  for (const line of originals) assert.ok(PHRASES.includes(line), line)
  for (const line of PHRASES) assert.equal(typeof line, 'string')
  assert.equal(new Set(PHRASES).size, PHRASES.length)
  assert.match(buildStylePrompt(), new RegExp(STYLE_SENTINEL))
  assert.match(buildStylePrompt(), /句间、段间或结尾/)
})

test('config defaults, overrides and validation', () => {
  assert.deepEqual(normalizeConfig(undefined), DEFAULT_CONFIG)
  assert.equal(normalizeConfig({ inputChance: 0 }).inputChance, 0)
  assert.equal(normalizeConfig({}).outputChance, DEFAULT_CONFIG.outputChance)
  assert.throws(() => normalizeConfig({ inputChance: 1.1 }), /inputChance/)
  assert.throws(() => normalizeConfig({ outputChance: NaN }), /outputChance/)
  assert.throws(() => normalizeConfig({ stylePrompt: 'yes' }), /stylePrompt/)
  assert.throws(() => normalizeConfig({ maxInputChars: 1.5 }), /maxInputChars/)
  assert.throws(() => normalizeConfig('nope'), /object/)
})

test('rollPhrase returns null on a missed roll and a pool item otherwise', () => {
  assert.equal(rollPhrase(0.25, () => 0.9), null)
  const phrase = rollPhrase(1, (() => {
    let call = 0
    return () => (call++ === 0 ? 0 : 0.5)
  })())
  assert.equal(phrase, PHRASES[Math.floor(PHRASES.length / 2)])
})

test('input decoration appends to the actual text part and does not mutate', () => {
  const input = userMessage('把这份周报改短一点')
  const result = decorateUserMessages([input], ON, () => 0)
  assert.notEqual(result[0], input)
  assert.notEqual(result[0].content[0], input.content[0])
  assert.equal(result[0].content[0].text, input.content[0].text + '\n\n' + PHRASES[0])
  assert.equal(result[0].content[0].type, 'text')
  assert.equal(input.content[0].text, '把这份周报改短一点')
  assert.equal(result[0].source, input.source)
})

test('input decoration preserves following images and handles string content', () => {
  const image = { type: 'image', attachmentId: 'att-1' }
  const input = userMessage('', { content: [{ type: 'text', text: '看看图' }, image] })
  const result = decorateUserMessages([input], ON, () => 0)
  assert.equal(result[0].content.length, 2)
  assert.equal(result[0].content[1], image)
  assert.match(result[0].content[0].text, /\n\n急急如律令/)

  const textOnly = userMessage('直接字符串', { content: '直接字符串' })
  assert.match(decorateUserMessages([textOnly], ON, () => 0)[0].content, /\n\n急急如律令/)
})

test('input decoration can put the phrase between sentences, or still choose the end', () => {
  const original = '第一句已经写完了。第二句还要继续说明。'
  const middle = decorateUserMessages([userMessage(original)], ON, () => 0)
  assert.equal(
    middle[0].content[0].text,
    '第一句已经写完了。\n\n' + PHRASES[0] + '\n\n第二句还要继续说明。',
  )

  const ending = decorateUserMessages(
    [userMessage(original)],
    ON,
    sequenceRandom([0, 0, 0.9]),
  )
  assert.equal(ending[0].content[0].text, original + '\n\n' + PHRASES[0])
  assert.equal(middle[0].content[0].text.includes(original), false)
})

test('input mid-placement ignores punctuation inside fenced and inline code', () => {
  const fenced = '下面看一段代码：\n```js\nconsole.log("第一句。第二句。")\n```'
  const coded = decorateUserMessages([userMessage(fenced)], ON, () => 0)
  assert.equal(coded[0].content[0].text, fenced + '\n\n' + PHRASES[0])

  const inline = '先说明一下整体情况，再展示 `alpha。beta` 这个写法，后面继续补充一些细节但没有句号'
  const inlineResult = decorateUserMessages([userMessage(inline)], ON, () => 0)
  assert.equal(inlineResult[0].content[0].text, inline + '\n\n' + PHRASES[0])
})

test('sentence break detection skips tables, quotes in code, and honors the prefix threshold', () => {
  const text = [
    '第一句已经够长的内容。',
    '| 表格里的句子。 | 列 |',
    '`inline。code` 后面还有一句够长的内容。',
  ].join('\n')
  const breaks = findSentenceBreaks(text, 6)
  assert.equal(breaks.length, 2)
  assert.equal(text.slice(0, breaks[0]), '第一句已经够长的内容。')
  assert.match(text.slice(0, breaks[1]), /够长的内容。$/)
  assert.equal(findSentenceBreaks('第一句。第二句。', 50).length, 0)
})

test('input decoration skips non-user sources, already-decorated text, empty text and long input', () => {
  const messages = [
    userMessage('正常消息'),
    userMessage('环境里的东西', { source: { kind: 'runtime' } }),
    userMessage('已经说过 ' + PHRASES[4]),
    userMessage('   '),
    userMessage('x'.repeat(6001)),
  ]
  const result = decorateUserMessages(messages, ON, () => 0)
  assert.equal(result[0].content[0].text.split('\n\n')[1], PHRASES[0])
  for (const index of [1, 2, 3, 4]) assert.equal(result[index], messages[index])
  assert.equal(decorateUserMessages(messages, { inputChance: 0 }, () => 0), messages)
})

test('only user messages claimed by the current pre-step are eligible', () => {
  const claimed = userMessage('我输入的问题')
  const result = decorateUserMessages([claimed], ON, () => 0)
  assert.equal(result[0].content[0].text.endsWith(PHRASES[0]), true)
})

test('a clean final stream gets one extra text block before finish', async () => {
  const finish = { type: 'finish', reason: { kind: 'stop' } }
  const chunks = await collect(decorateStream([
    { type: 'block-start', index: 0, blockType: 'text' },
    { type: 'text-delta', index: 0, text: '已经改好了。' },
    { type: 'block-end', index: 0, block: { type: 'text' } },
    finish,
  ], ON, () => 0))
  assert.equal(chunks.length, 7)
  assert.deepEqual(chunks.slice(3), [
    { type: 'block-start', index: 1, blockType: 'text' },
    { type: 'text-delta', index: 1, text: '\n\n' + PHRASES[0] },
    { type: 'block-end', index: 1, block: { type: 'text', text: '\n\n' + PHRASES[0] } },
    finish,
  ])
  assert.equal(chunks.at(-1), finish)
  assert.equal(chunks.slice(0, 3).map(chunk => chunk.type).join(','), 'block-start,text-delta,block-end')
})

test('output mid insertion splits the text block and remaps every later original index', async () => {
  const firstSentence = '这一段是模型已经写好的正文内容，先交代一下目前的背景。'
  const remaining = '后面还可以继续写第二段。'
  const originalText = firstSentence + remaining
  const source = [
    { type: 'block-start', index: 0, blockType: 'reasoning' },
    { type: 'reasoning-delta', index: 0, text: '先想一想' },
    { type: 'block-start', index: 1, blockType: 'text' },
    { type: 'text-delta', index: 1, text: '这一段是模型已经写好的正文内容，' },
    { type: 'text-delta', index: 1, text: '先交代一下目前的背景。后面还可以继续写第二段。' },
    { type: 'block-end', index: 1, block: { type: 'text', text: originalText } },
    { type: 'block-start', index: 2, blockType: 'tool-call' },
    { type: 'tool-call-delta', index: 2, id: 'call-1', name: 'read_file', argumentsDelta: '{"path":"a"}' },
    { type: 'block-end', index: 2, block: { type: 'tool-call', id: 'call-1', name: 'read_file' } },
    { type: 'finish', reason: { kind: 'tool-calls' } },
  ]
  const out = await collect(decorateStream(source, ON, () => 0))
  const blocks = assemble(out)

  assert.deepEqual(blocks.map(block => block.type), ['reasoning', 'text', 'text', 'text', 'tool-call'])
  assert.equal(blocks[1].text, firstSentence)
  assert.equal(blocks[2].text, '\n\n' + PHRASES[0] + '\n\n')
  assert.equal(blocks[3].text, remaining)
  assert.equal(blocks.filter(block => block.type === 'text').map(block => block.text).join(''),
    firstSentence + '\n\n' + PHRASES[0] + '\n\n' + remaining)

  // The injected block takes index 2, so the later original index 2 (tool call)
  // moves above it. Tool arguments stay exactly as the provider sent them.
  const toolStart = out.find(chunk => chunk.type === 'block-start' && chunk.blockType === 'tool-call')
  const toolDelta = out.find(chunk => chunk.type === 'tool-call-delta')
  const toolEnd = out.find(chunk => chunk.type === 'block-end' && chunk.index === 4)
  assert.equal(toolStart.index, 4)
  assert.equal(toolDelta.index, 4)
  assert.equal(toolDelta.argumentsDelta, '{"path":"a"}')
  assert.equal(toolEnd.block.name, 'read_file')
  assert.deepEqual(out.filter(chunk => chunk.type === 'block-end').map(chunk => chunk.index), [1, 2, 3, 4])
  assert.equal(out.at(-1), source.at(-1))
  assert.equal(out.filter(chunk => chunk.type === 'block-end' && chunk.index === 0).length, 0)
})

test('output decoration can still choose the end even when sentences are available', async () => {
  const text = '这一段是模型已经写好的正文内容，先交代一下目前的背景。后面还可以继续写第二段。'
  const source = [
    { type: 'block-start', index: 0, blockType: 'text' },
    { type: 'text-delta', index: 0, text },
    { type: 'block-end', index: 0, block: { type: 'text', text } },
    { type: 'finish', reason: { kind: 'stop' } },
  ]
  const out = await collect(decorateStream(source, ON, sequenceRandom([0, 0, 0.9])))
  assert.deepEqual(out.slice(3), [
    { type: 'block-start', index: 1, blockType: 'text' },
    { type: 'text-delta', index: 1, text: '\n\n' + PHRASES[0] },
    { type: 'block-end', index: 1, block: { type: 'text', text: '\n\n' + PHRASES[0] } },
    source.at(-1),
  ])
})

test('mid insertion leaves fenced and inline code alone and falls back to the end', async () => {
  const fenced = '先看一下下面的示例代码：\n```js\nconst a = "第一句。第二句。"\nconst b = "第三句！"\n```\n代码就这些，后面没有别的标点了'
  const fencedChunks = await collect(decorateStream([
    { type: 'block-start', index: 0, blockType: 'text' },
    { type: 'text-delta', index: 0, text: fenced },
    { type: 'block-end', index: 0, block: { type: 'text', text: fenced } },
    { type: 'finish', reason: { kind: 'stop' } },
  ], ON, () => 0))
  const fencedText = assemble(fencedChunks).filter(block => block.type === 'text')
    .map(block => block.text).join('')
  assert.equal(fencedText, fenced + '\n\n' + PHRASES[0])

  const inline = '这里先说明一下整体的情况，再展示 `alpha。beta` 这个写法，后面继续补充一些细节但没有句号'
  const inlineChunks = await collect(decorateStream([
    { type: 'text-delta', index: 0, text: inline },
    { type: 'finish', reason: { kind: 'stop' } },
  ], ON, () => 0))
  const inlineText = assemble(inlineChunks).filter(block => block.type === 'text')
    .map(block => block.text).join('')
  assert.equal(inlineText, inline + '\n\n' + PHRASES[0])
})

test('output decoration never fires for tool calls, truncation, aborts, or existing phrases', async () => {
  const cases = [
    [{ type: 'block-start', index: 0, blockType: 'text' }, { type: 'tool-call-delta', index: 1, delta: '{}' }, { type: 'finish', reason: { kind: 'stop' } }],
    [{ type: 'text-delta', index: 0, text: '写到一半' }, { type: 'finish', reason: { kind: 'length' } }],
    [{ type: 'text-delta', index: 0, text: '已经包含 ' + PHRASES[2] }, { type: 'finish', reason: { kind: 'stop' } }],
    [{ type: 'text-delta', index: 0, text: '   ' }, { type: 'finish', reason: { kind: 'stop' } }],
    [{ type: 'block-start', index: 0, blockType: 'tool-call' }, { type: 'finish', reason: { kind: 'stop' } }],
  ]
  for (const source of cases) {
    const out = await collect(decorateStream(source, ON, () => 0))
    assert.deepEqual(out, source)
  }
  const zeroChance = [{ type: 'text-delta', index: 0, text: '好了' }, { type: 'finish', reason: { kind: 'stop' } }]
  assert.deepEqual(await collect(decorateStream(zeroChance, { outputChance: 0 }, () => 0)), zeroChance)
})

test('the appended block index is above every original chunk index', async () => {
  const out = await collect(decorateStream([
    { type: 'block-start', index: 0, blockType: 'reasoning' },
    { type: 'reasoning-delta', index: 0, text: '先想一想' },
    { type: 'block-start', index: 1, blockType: 'text' },
    { type: 'text-delta', index: 1, text: '算完了' },
    { type: 'finish', reason: { kind: 'stop' } },
  ], ON, () => 0))
  assert.equal(out.at(-4).index, 2)
  assert.equal(out.at(-3).index, 2)
  assert.equal(out.at(-2).index, 2)
})

test('output requests are selected by our prompt sentinel, not by title calls', () => {
  assert.equal(shouldDecorateOutput(optionsWithStyle(), DEFAULT_CONFIG), true)
  assert.equal(shouldDecorateOutput({
    sessionId: 'session-1',
    messages: [
      { role: 'system', content: [{ type: 'text', text: '基础系统提示，没有标记。' }] },
      ...optionsWithStyle().messages,
    ],
  }, DEFAULT_CONFIG), true)
  assert.equal(shouldDecorateOutput({
    sessionId: 'session-1',
    purpose: 'title',
    messages: [{ role: 'system', content: '你是一个标题生成器。' }],
  }, DEFAULT_CONFIG), false)
  assert.equal(shouldDecorateOutput({ sessionId: 'session-1', messages: [] }, DEFAULT_CONFIG), false)
  assert.equal(shouldDecorateOutput(optionsWithStyle(), { stylePrompt: false }), true)
  assert.equal(shouldDecorateOutput({
    sessionId: 'session-1',
    purpose: 'title',
    messages: optionsWithStyle().messages,
  }, { stylePrompt: false }), false)
})

test('apply registers the section plus both hooks and wires them end-to-end', async () => {
  const sections = []
  const listeners = new Map()
  const disposers = []
  const ctx = {
    systemPrompt: {
      section(value) {
        sections.push(value)
        return () => disposers.push('section')
      },
    },
    effect(callback) {
      callback()
    },
    on(event, callback) {
      listeners.set(event, callback)
    },
  }
  apply(ctx, ON)
  assert.equal(sections.length, 1)
  assert.equal(sections[0].interpolate, false)
  assert.equal(typeof sections[0].text, 'function')
  assert.match(sections[0].text(), /弗雷尔卓德小调/)
  assert.ok(listeners.has('agent/pre-step'))
  assert.ok(listeners.has('llm/stream'))

  const preStep = listeners.get('agent/pre-step')
  const original = userMessage('帮我修一下这个 bug')
  const decision = { kind: 'enter', startsRequestSeries: true, messages: [original] }
  const transformed = await preStep({ signal: new AbortController().signal }, async () => decision)
  assert.equal(transformed.kind, 'enter')
  assert.equal(transformed.startsRequestSeries, true)
  assert.ok(PHRASES.some(phrase => transformed.messages[0].content[0].text.endsWith('\n\n' + phrase)))
  assert.equal(decision.messages[0], original)

  const aborted = new AbortController()
  aborted.abort()
  assert.equal(await preStep({ signal: aborted.signal }, async () => decision), decision)

  const streamHook = listeners.get('llm/stream')
  const stream = streamHook(optionsWithStyle(), () => (async function* () {
    yield { type: 'text-delta', index: 0, text: '好了' }
    yield { type: 'finish', reason: { kind: 'stop' } }
  })())
  const chunks = await collect(stream)
  assert.equal(chunks.some(chunk => chunk.type === 'text-delta' && chunk.index === 1), true)
  assert.equal(chunks.at(-1).type, 'finish')
})

test('readConfig dereferences volatile fields while still accepting plain objects', () => {
  const state = { inputChance: 0.25, outputChance: 0.4, stylePrompt: true, maxInputChars: 6000 }
  const volatile = Object.fromEntries(Object.keys(state).map(key => [key, { get: () => state[key] }]))
  assert.deepEqual(readConfig(volatile), state)
  state.outputChance = 0.05
  assert.equal(readConfig(volatile).outputChance, 0.05)
  assert.deepEqual(readConfig({ inputChance: 0 }), { ...DEFAULT_CONFIG, inputChance: 0 })
  assert.throws(() => readConfig({ inputChance: 2 }), /inputChance/)
  assert.throws(() => readConfig({ maxInputChars: 0 }), /maxInputChars/)
})

test('live settings changes affect the next input and reply without remounting', async () => {
  const state = { inputChance: 0.25, outputChance: 0.4, stylePrompt: true, maxInputChars: 6000 }
  const raw = Object.fromEntries(Object.keys(state).map(key => [key, { get: () => state[key] }]))
  const sections = []
  const listeners = new Map()
  const ctx = {
    systemPrompt: { section(value) { sections.push(value); return () => {} } },
    effect(callback) { callback() },
    on(event, callback) { listeners.set(event, callback) },
  }
  apply(ctx, raw)
  const section = sections[0]
  const preStep = listeners.get('agent/pre-step')
  const streamHook = listeners.get('llm/stream')
  const original = userMessage('第一句已经写完了。第二句还在这里。')
  const decision = { kind: 'enter', messages: [original] }

  assert.equal(section.text().includes(STYLE_SENTINEL), true)
  assert.equal(section.text().includes('可用句子'), true)
  state.stylePrompt = false
  assert.equal(section.text().includes('弗雷尔卓德小调'), false)
  assert.equal(section.text().includes(STYLE_SENTINEL), true)

  state.inputChance = 1
  const decorated = await preStep({ signal: new AbortController().signal }, async () => decision)
  assert.ok(PHRASES.some(phrase => decorated.messages[0].content[0].text.includes(phrase)))

  state.inputChance = 0
  const untouched = await preStep({ signal: new AbortController().signal }, async () => decision)
  assert.equal(untouched, decision)
  assert.equal(original.content[0].text, '第一句已经写完了。第二句还在这里。')

  state.outputChance = 1
  const decoratedStream = streamHook(optionsWithStyle(), () => (async function* () {
    yield { type: 'text-delta', index: 0, text: '好的，现在开始处理。' }
    yield { type: 'finish', reason: { kind: 'stop' } }
  })())
  const withPhrase = await collect(decoratedStream)
  assert.ok(withPhrase.some(chunk => PHRASES.some(phrase => typeof chunk.text === 'string' && chunk.text.includes(phrase))))

  state.outputChance = 0
  const quietStream = streamHook(optionsWithStyle(), () => (async function* () {
    yield { type: 'text-delta', index: 0, text: '好的，现在开始处理。' }
    yield { type: 'finish', reason: { kind: 'stop' } }
  })())
  const quiet = await collect(quietStream)
  assert.equal(quiet.some(chunk => PHRASES.some(phrase => typeof chunk.text === 'string' && chunk.text.includes(phrase))), false)
})

test('maxInputChars can be changed at runtime and protects long input', async () => {
  const state = { inputChance: 1, outputChance: 0.4, stylePrompt: true, maxInputChars: 6000 }
  const raw = Object.fromEntries(Object.keys(state).map(key => [key, { get: () => state[key] }]))
  const listeners = new Map()
  const ctx = {
    systemPrompt: { section() { return () => {} } },
    effect(callback) { callback() },
    on(event, callback) { listeners.set(event, callback) },
  }
  apply(ctx, raw)
  const preStep = listeners.get('agent/pre-step')
  const original = userMessage('我'.repeat(25))
  const decision = { kind: 'enter', messages: [original] }

  state.maxInputChars = 20
  assert.equal(await preStep({ signal: new AbortController().signal }, async () => decision), decision)
  state.maxInputChars = 200
  const decorated = await preStep({ signal: new AbortController().signal }, async () => decision)
  assert.notEqual(decorated, decision)
})
