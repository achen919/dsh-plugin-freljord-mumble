import z from '@deepseek-ai/schemastery'
import {
  STYLE_SENTINEL,
  buildStyleMarker,
  buildStylePrompt,
  decorateStream,
  decorateUserMessages,
  readConfig,
  shouldDecorateOutput,
} from './lib/core.js'

export const name = 'freljord-mumble'
export const inject = ['systemPrompt']

// Volatile fields are live references: the settings page can change them
// without remounting the plugin, and readConfig() dereferences them on use.
export const Config = z.object({
  outputChance: z.number().min(0).max(1).step(0.05).default(0.4)
    .description('Probability that an assistant reply gets a phrase (0–1).')
    .volatile(),
  inputChance: z.number().min(0).max(1).step(0.05).default(0.25)
    .description('Probability that a user message gets a phrase (0–1).')
    .volatile(),
  maxInputChars: z.number().min(200).max(60000).step(100).default(6000)
    .description('User messages longer than this are left untouched.')
    .volatile(),
  stylePrompt: z.boolean().default(true)
    .description('Also let the model pick a phrase while writing.')
    .volatile(),
})

/**
 * Add a small, optional speaking-style prompt and two low-probability
 * decorations: one on model-visible user text and one on assistant prose.
 * Either decoration can land between sentences or at the end.
 */
export function apply(ctx, rawConfig) {
  // Fail fast on invalid startup config. Subsequent reads happen at each use
  // site so settings changes take effect on the next message.
  readConfig(rawConfig)

  ctx.effect(() => ctx.systemPrompt.section({
    name: 'freljord-mumble/style',
    order: 860,
    // Keep the sentinel even with stylePrompt off: it identifies agent-loop
    // requests so outputChance can still decorate replies without nudging
    // the model to invent phrases on its own.
    text: () => readConfig(rawConfig).stylePrompt ? buildStylePrompt() : buildStyleMarker(),
    interpolate: false,
  }))

  // The incoming list is claimed user input. Decorate the actual pre-step
  // decision so the phrase is durable and visible to later model requests.
  ctx.on('agent/pre-step', async ({ signal }, next) => {
    const decision = await next()
    if (decision?.kind !== 'enter' || signal?.aborted) return decision
    const config = readConfig(rawConfig)
    const messages = decorateUserMessages(decision.messages, config)
    return messages === decision.messages ? decision : { ...decision, messages }
  })

  // Decorate only text prose on agent-loop streams. A mid-reply phrase may
  // arrive before a later tool call; code and tool-call chunks are not edited.
  ctx.on('llm/stream', (options, next) => {
    const stream = next()
    const config = readConfig(rawConfig)
    if (!shouldDecorateOutput(options, config)) return stream
    return decorateStream(stream, config)
  })
}

export { STYLE_SENTINEL }
