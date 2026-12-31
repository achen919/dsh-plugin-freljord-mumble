/**
 * Pure helpers for the Freljord-mumble plugin.
 *
 * Nothing here imports DSH or Cordis, so it can be unit-tested and reused by
 * another shell. The wording is deliberately loose and playful.
 */

export const STYLE_SENTINEL = 'frl-mumble-sentinel-7f3a'

// The first five are the user's originals. The rest are extra lines found in
// public transcriptions; spelling differs between clips, covers and ASR.
export const PHRASES = Object.freeze([
  '急急如律令，妈咪呗呗哄',
  '我呜哩耶嘿哈撒给，我是废废以废废',
  '库其玛其以给给玛其以给给',
  '冷崩冷崩一冷崩',
  '那个哗愣嘎嘣嗡了一嗡',
  '急急那如律令，妈咪呗呗哄',
  '这愣蹦已愣蹦，愣蹦嘣出了一个坑',
  '这愣蹦已愣蹦，愣蹦妈咪贝贝轰',
  '我喂嗡喂嗡响了喂嗡，半生尽在不言中',
  '花楞嘎嘣摸了一嘣，我的岁月一阵风',
  '汪汪我要汪',
  '胡骑马骑一对对马骑一对对骑骑',
  '那如绿林玛尼贝贝哄',
])

export const DEFAULT_CONFIG = Object.freeze({
  inputChance: 0.25,
  outputChance: 0.4,
  stylePrompt: true,
  maxInputChars: 6000,
})

function inRange(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new TypeError(`freljord-mumble: ${name} must be a finite number from 0 to 1`)
  }
  return value
}

export function normalizeConfig(value) {
  if (value === undefined || value === null) return { ...DEFAULT_CONFIG }
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('freljord-mumble: config must be an object')
  }
  const config = { ...DEFAULT_CONFIG, ...value }
  inRange(config.inputChance, 'inputChance')
  inRange(config.outputChance, 'outputChance')
  if (typeof config.stylePrompt !== 'boolean') {
    throw new TypeError('freljord-mumble: stylePrompt must be a boolean')
  }
  if (!Number.isInteger(config.maxInputChars) || config.maxInputChars < 1) {
    throw new TypeError('freljord-mumble: maxInputChars must be a positive integer')
  }
  return config
}

/**
 * DSH passes fields declared with `.volatile()` as live references so the
 * running plugin sees settings-page changes without a remount. Accept both
 * those references and the plain objects used by unit tests / older hosts.
 */
export function readConfig(value) {
  if (value === undefined || value === null) return normalizeConfig(value)
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('freljord-mumble: config must be an object')
  }
  const plain = {}
  for (const [key, item] of Object.entries(value)) {
    plain[key] = item && typeof item.get === 'function' ? item.get() : item
  }
  return normalizeConfig(plain)
}

export function buildStyleMarker() {
  return `<!-- ${STYLE_SENTINEL} -->`
}

export function buildStylePrompt(phrases = PHRASES) {
  return [
    '【弗雷尔卓德小调口癖】',
    '正常回答就好，只是偶尔可以在用户可见的正文里夹一句像空耳或顺口溜的口癖，让普通聊天突然跑偏一下。可以放在正文的句间、段间或结尾，单独成段或夹在两句话中间都行，不一定要放最后；每次回复最多一句，不必每轮都用。可用句子：' + phrases.join('；') + '。',
    '别刻意解释这句口癖，也别为了用它硬凑字数。不要把它写进代码、命令、文件名、JSON、工具调用参数、引用原文或错误信息里，也别让它影响事实、必要步骤或安全提醒；碰到严肃内容就克制一点。',
    buildStyleMarker(),
  ].join('\n')
}

function contentText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  let text = ''
  for (const part of content) {
    if (part?.type === 'text' && typeof part.text === 'string') text += part.text
  }
  return text
}

export function containsPhrase(text) {
  return PHRASES.some(phrase => text.includes(phrase))
}

const MIDDLE_SHARE = 0.5
const INPUT_MIDDLE_MIN_BEFORE = 6
const OUTPUT_MIDDLE_MIN_BEFORE = 24

function chooseMiddle(random) {
  const value = random()
  return value >= 0 && value < MIDDLE_SHARE
}

/**
 * Find places where a complete spoken sentence ends in visible prose. Fenced
 * code, inline code, and markdown table rows are deliberately ignored.
 * Returned positions point just after the sentence's closing punctuation.
 */
export function findSentenceBreaks(text, minBefore = 0) {
  if (typeof text !== 'string' || text === '') return []
  const breaks = []
  const sentenceEnd = /[。！？!?]+[”’」』）)\]】]*|[.!?]+["')\]]*(?=\s|$)/g
  let fence = null
  let offset = 0
  for (const line of text.split('\n')) {
    const lineStart = offset
    offset += line.length + 1
    const trimmed = line.trimStart()
    const fenceLine = trimmed.match(/^(`{3,}|~{3,})/)
    if (fenceLine) {
      const marker = fenceLine[1][0]
      if (fence === null) fence = marker
      else if (fence === marker) fence = null
      continue
    }
    if (fence !== null || trimmed.startsWith('|')) continue

    sentenceEnd.lastIndex = 0
    let match
    while ((match = sentenceEnd.exec(line)) !== null) {
      const end = lineStart + match.index + match[0].length
      const ticks = line.slice(0, match.index + match[0].length).match(/`+/g)
      if (ticks && ticks.length % 2 === 1) continue
      if (text.slice(0, end).replace(/\s/g, '').length >= minBefore) breaks.push(end)
    }
  }
  return breaks
}

function chooseInputMiddle(text, random) {
  const candidates = findSentenceBreaks(text, INPUT_MIDDLE_MIN_BEFORE)
    .filter(position => text.slice(position).trim() !== '')
  if (candidates.length === 0) return null
  let ticket = random()
  if (!(ticket >= 0 && ticket < 1)) ticket = 0
  return candidates[Math.floor(ticket * candidates.length)]
}

/** A random number in [0, 1), or null when this chance roll does not fire. */
export function rollPhrase(chance, random = Math.random, phrases = PHRASES) {
  if (chance <= 0 || random() >= chance) return null
  let ticket = random()
  if (!(ticket >= 0 && ticket < 1)) ticket = 0
  return phrases[Math.floor(ticket * phrases.length)] ?? phrases[0]
}

function eligibleClaim(message) {
  return message?.role === 'user' && message.source?.kind === 'user'
}

/**
 * Put a phrase into the last text part of newly claimed, human-authored user
 * messages: after a complete sentence when one is available, otherwise at the
 * end. This is what the model and future turns see, not a CSS ornament.
 */
export function decorateUserMessages(messages, rawConfig, random = Math.random) {
  const config = normalizeConfig(rawConfig)
  if (config.inputChance <= 0 || !Array.isArray(messages)) return messages

  let changed = false
  const output = messages.map(message => {
    if (!eligibleClaim(message)) return message
    const text = contentText(message.content)
    if (text.trim() === '' || text.length > config.maxInputChars || containsPhrase(text)) return message
    const phrase = rollPhrase(config.inputChance, random)
    if (!phrase) return message

    changed = true
    const placement = chooseMiddle(random) ? 'middle' : 'end'
    const decorate = value => {
      const position = placement === 'middle' ? chooseInputMiddle(value, random) : null
      if (position !== null) {
        return value.slice(0, position) + '\n\n' + phrase + '\n\n'
          + value.slice(position).replace(/^\s+/, '')
      }
      return value + '\n\n' + phrase
    }
    if (typeof message.content === 'string') {
      return { ...message, content: decorate(message.content) }
    }

    // Prefer the last text part, keeping any following images or attachments.
    const content = [...message.content]
    for (let index = content.length - 1; index >= 0; index -= 1) {
      const part = content[index]
      if (part?.type === 'text' && typeof part.text === 'string') {
        content[index] = { ...part, text: decorate(part.text) }
        break
      }
    }
    return { ...message, content }
  })
  return changed ? output : messages
}

/** True only for the agent-loop requests our style prompt was attached to. */
export function shouldDecorateOutput(options, rawConfig) {
  const config = normalizeConfig(rawConfig)
  if (!options || !Array.isArray(options.messages)) return false
  if (config.stylePrompt) {
    // DSH can keep the base prompt and plugin-added sections as separate
    // system messages, so inspect every system-role message instead of only
    // the first one.
    return options.messages.some(message =>
      message?.role === 'system' && contentText(message?.content).includes(STYLE_SENTINEL))
  }

  // stylePrompt:false means the model gets no style instruction. Still support
  // deterministic replies for the main loop, while avoiding title/summary
  // side requests and requests with an explicit raw system string.
  return typeof options.sessionId === 'string'
    && !options.purpose
    && options.system === undefined
    && options.messages[0]?.role === 'system'
}

/**
 * Wrap a provider chunk stream and occasionally add one text block. Half of
 * hits become a paragraph between complete sentences of visible prose; if a
 * reply has no such sentence, and for the other half, a clean final reply gets
 * the phrase at its end. Mid-reply insertion splits the original text block
 * and moves all of its later chunks to a fresh index, so a future tool call
 * can never collide with an injected block index. Once inserted, the original
 * prose is otherwise left untouched; tool arguments are never inspected or
 * rewritten.
 */
export async function* decorateStream(source, rawConfig, random = Math.random) {
  const config = normalizeConfig(rawConfig)
  let text = ''
  let maxOutputIndex = -1
  let sawToolCall = false
  let rolled = false
  let phrase = null
  let wantsMiddle = false
  let inserted = false
  let splitOriginal = null
  let suffixIndex = null
  let suffixStarted = false
  let suffixNeedsTrim = true
  const indexMap = new Map()
  const blockTexts = new Map()
  const allocateIndex = () => {
    maxOutputIndex += 1
    return maxOutputIndex
  }

  for await (const chunk of source) {
    if (!chunk || typeof chunk !== 'object') {
      yield chunk
      continue
    }
    const type = typeof chunk.type === 'string' ? chunk.type : ''
    const blockType = typeof chunk.blockType === 'string'
      ? chunk.blockType
      : typeof chunk.block?.type === 'string' ? chunk.block.type : ''
    if (type.includes('tool') || blockType.toLowerCase().includes('tool')) sawToolCall = true

    if (inserted) {
      if (type === 'finish' || !Number.isInteger(chunk.index)) {
        yield chunk
        continue
      }
      const originalIndex = chunk.index
      if (originalIndex === splitOriginal) {
        if (type === 'text-delta' && typeof chunk.text === 'string') {
          let next = chunk.text
          if (suffixNeedsTrim) {
            next = next.replace(/^\s+/, '')
            if (next.length > 0) suffixNeedsTrim = false
          }
          if (next.length === 0) continue
          if (!suffixStarted) {
            suffixStarted = true
            yield { type: 'block-start', index: suffixIndex, blockType: 'text' }
          }
          yield { ...chunk, index: suffixIndex, text: next }
          blockTexts.set(suffixIndex, (blockTexts.get(suffixIndex) || '') + next)
        } else if (type === 'block-end') {
          if (suffixStarted) {
            suffixStarted = false
            yield {
              type: 'block-end',
              index: suffixIndex,
              block: { type: 'text', text: blockTexts.get(suffixIndex) || '' },
            }
          }
        } else if (type === 'block-delta' && suffixStarted) {
          yield { ...chunk, index: suffixIndex }
        }
        continue
      }
      if (!indexMap.has(originalIndex)) indexMap.set(originalIndex, allocateIndex())
      yield { ...chunk, index: indexMap.get(originalIndex) }
      continue
    }

    const originalIndex = chunk.index
    if (Number.isInteger(originalIndex)) {
      if (!indexMap.has(originalIndex)) indexMap.set(originalIndex, originalIndex)
      if (originalIndex > maxOutputIndex) maxOutputIndex = originalIndex
    }

    if (type === 'text-delta' && typeof chunk.text === 'string') {
      if (!rolled) {
        rolled = true
        phrase = rollPhrase(config.outputChance, random)
        if (phrase) wantsMiddle = chooseMiddle(random)
      }
      const beforeLength = text.length
      const previousBlockText = blockTexts.get(originalIndex) || ''
      text += chunk.text

      if (wantsMiddle && phrase && !containsPhrase(text)) {
        const boundary = findSentenceBreaks(text, OUTPUT_MIDDLE_MIN_BEFORE)
          .find(position => position >= beforeLength)
        if (boundary !== undefined) {
          const cut = boundary - beforeLength
          const prefixChunk = chunk.text.slice(0, cut)
          const prefixBlockText = previousBlockText + prefixChunk
          if (prefixChunk.length > 0) yield { ...chunk, text: prefixChunk }
          blockTexts.set(originalIndex, prefixBlockText)
          yield { type: 'block-end', index: originalIndex, block: { type: 'text', text: prefixBlockText } }

          const decorationIndex = allocateIndex()
          const decorationText = '\n\n' + phrase + '\n\n'
          yield { type: 'block-start', index: decorationIndex, blockType: 'text' }
          yield { type: 'text-delta', index: decorationIndex, text: decorationText }
          yield {
            type: 'block-end',
            index: decorationIndex,
            block: { type: 'text', text: decorationText },
          }

          suffixIndex = allocateIndex()
          splitOriginal = originalIndex
          indexMap.set(originalIndex, suffixIndex)
          inserted = true
          let rest = chunk.text.slice(cut)
          if (suffixNeedsTrim) {
            rest = rest.replace(/^\s+/, '')
            if (rest.length > 0) suffixNeedsTrim = false
          }
          if (rest.length > 0) {
            suffixStarted = true
            yield { type: 'block-start', index: suffixIndex, blockType: 'text' }
            yield { type: 'text-delta', index: suffixIndex, text: rest }
            blockTexts.set(suffixIndex, rest)
          }
          continue
        }
      }

      blockTexts.set(originalIndex, previousBlockText + chunk.text)
      yield chunk
      continue
    }

    if (type === 'finish' && phrase) {
      const cleanFinal = chunk.reason?.kind === 'stop'
        && !sawToolCall
        && text.trim() !== ''
        && !containsPhrase(text)
      if (cleanFinal) {
        inserted = true
        const index = allocateIndex()
        const decorationText = '\n\n' + phrase
        yield { type: 'block-start', index, blockType: 'text' }
        yield { type: 'text-delta', index, text: decorationText }
        yield { type: 'block-end', index, block: { type: 'text', text: decorationText } }
      }
    }
    yield chunk
  }
}

export { contentText as messageText }
