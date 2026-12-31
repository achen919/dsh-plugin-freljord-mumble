import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// The settings UI is shipped as a plain browser module (no JSX build step).
// Capture its module definition and exercise the registration logic with a
// small Cordis-shaped test double, so a wrong config namespace cannot ship.
const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const bundleSource = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')
let definition
const previousWindow = globalThis.window
globalThis.window = { __ModuleLoader__: { load(value) { definition = value } } }
try {
  await import('../lib/client.js')
} finally {
  if (previousWindow === undefined) delete globalThis.window
  else globalThis.window = previousWindow
}

test('client module is registered under the package name and exports its plugin', () => {
  assert.equal(definition.id, packageJson.name)
  assert.deepEqual(packageJson.dsh.client, {
    platform: 'web',
    inject: ['@deepseek-ai/dsh-client-ui-settings'],
  })
  assert.equal(packageJson.exports['./client'], './lib/client.js')
  const exported = definition.factory((name) => {
    assert.equal(name, 'react')
    return {}
  })
  assert.equal(typeof exported.apply, 'function')
  assert.deepEqual(exported.inject, ['slots', 'configForms'])
})

test('settings form is keyed by the package name and registers a settings.section slot', () => {
  const scope = { getSnapshot() {}, subscribe() { return () => {} }, set() {} }
  const calls = []
  let slotDescription
  let slotComponent
  let effectDisposed = false
  const ctx = {
    configForms: {
      get(namespace) {
        calls.push(['configForms.get', namespace])
        return scope
      },
      whileServed(namespaces, register) {
        calls.push(['configForms.whileServed', [...namespaces]])
        return register(new Set(namespaces))
      },
    },
    slots: {
      inject(name, callback) {
        calls.push(['slots.inject', name])
        return callback()
      },
      register(description, component) {
        slotDescription = description
        slotComponent = component
        return () => { effectDisposed = true }
      },
    },
    effect(callback, label) {
      calls.push(['effect', label])
      return callback()
    },
  }
  const exported = definition.factory(() => ({}))
  exported.apply(ctx)

  assert.deepEqual(calls[0], ['configForms.get', 'dsh-plugin-freljord-mumble'])
  assert.deepEqual(calls[2], ['configForms.whileServed', ['dsh-plugin-freljord-mumble']])
  assert.equal(slotDescription.name, 'settings.section')
  assert.equal(slotDescription.id, 'freljord-mumble')
  assert.equal(slotDescription.label(), '弗雷尔卓德小调')
  assert.equal(slotDescription.inject().scope, scope)
  assert.equal(typeof slotComponent, 'function')
  assert.ok(calls.some(([, value]) => value === 'settings.section'))
})

test('client bundle contains the visible settings labels and no stale row-id lookup', () => {
  for (const label of ['AI 回答插入概率', '用户输入插入概率', '输入长度上限', '风格提示', '恢复默认值']) {
    assert.ok(bundleSource.includes(label), `missing label: ${label}`)
  }
  assert.ok(bundleSource.includes('const FORM_ID = "dsh-plugin-freljord-mumble"'))
  assert.equal(bundleSource.includes('get("freljord-mumble")'), false)
})
