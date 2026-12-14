import assert from 'node:assert/strict'
import test from 'node:test'
import { ESLint } from 'eslint'

test('ESLint parses TypeScript and Svelte TypeScript while retaining JavaScript checks', async () => {
  const eslint = new ESLint()
  const [typescript] = await eslint.lintText('type Value = { count: number }\n', {
    filePath: 'src/lint-parser-check.ts',
  })
  const [svelte] = await eslint.lintText(
    '<script lang="ts">type Props = { count: number }; let { count }: Props = $props()</script><p>{count}</p>',
    { filePath: 'src/lint-parser-check.svelte' }
  )
  const [javascript] = await eslint.lintText('missingFunction()\n', {
    filePath: 'src/lint-parser-check.js',
  })

  assert.deepEqual(typescript.messages, [])
  assert.deepEqual(svelte.messages, [])
  assert.ok(javascript.messages.some((message) => message.ruleId === 'no-undef'))
})
