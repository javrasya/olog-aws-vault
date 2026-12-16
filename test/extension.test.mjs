import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const extension = fileURLToPath(new URL('../', import.meta.url))

test('install the extension and type-check a Bedrock workflow config without contacting AWS', async (t) => {
  const root = realpathSync(mkdtempSync(join(process.platform === 'darwin' ? '/tmp' : tmpdir(), 'olog-vault-')))
  const home = join(root, 'home')
  const workspace = join(root, 'workspace')
  mkdirSync(home)
  mkdirSync(workspace)
  const env = {
    PATH: process.env.PATH,
    HOME: home,
    OLOG_HOME: join(home, '.olog'),
    OLOG_DAEMON_OWNER_PID: String(process.pid),
  }
  /** @param {string[]} args */
  const olog = (...args) => execFileSync('olog', args, { env, cwd: workspace, encoding: 'utf8', timeout: 30_000, stdio: 'pipe' })
  t.after(() => {
    try {
      olog('daemon', 'stop', '--force')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
  olog('extension', 'install', extension)
  let listed = olog('extension', 'ls')
  const deadline = Date.now() + 10_000
  while (/^olog-aws-vault\s+starting\b/m.test(listed) && Date.now() < deadline) {
    await delay(100)
    listed = olog('extension', 'ls')
  }
  assert.match(listed, /^olog-aws-vault\s+running\b/m)
  assert.match(listed, /^\s+login bedrock\s+claude-code, pi\s+AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_SESSION_TOKEN, AWS_CREDENTIAL_EXPIRATION/m)
  assert.doesNotMatch(listed, /AWS_CONTAINER_/)
  assert.doesNotMatch(listed, /^\s+provider /m)

  olog('workspace', 'register')
  const configDir = join(workspace, '.olog', 'workflows', 'example')
  mkdirSync(configDir, { recursive: true })
  for (const [harness, login] of [['pi', 'bedrock'], ['claude-code', 'bedrockLogin']]) {
    writeFileSync(join(workspace, 'workflow.ts'), `
import { agent, defineRoles, text, workflow } from '@olog/sdk'
const roles = defineRoles({ worker: { harness: '${harness}', model: 'test' } })
const check = agent<{ in: {} }>('check', { role: roles.worker, prompt: text\`Check.\` })
export default workflow('example', { params: {}, roles }).define(start => start.agent('check', check())).submit()
`)
    const config = `
import { Agent } from '@olog/core'
import { awsVault, config } from '@olog/sdk'
import { ${login} } from 'olog-aws-vault'
export default config('example').harnessLogin(Agent.all(), ${login}({
  credentials: awsVault({ profile: 'models' }), region: 'eu-north-1',
}))
`
    writeFileSync(join(configDir, 'config.ts'), config)
    const description = olog('describe', './workflow.ts')
    assert.match(description, /temporary AWS keys in session environment/)
    assert.match(description, /Agent\.all\(\).*bedrock\(region: eu-north-1\).*awsVault\(profile: models\)/)
    writeFileSync(join(configDir, 'config.ts'), config.replace('eu-north-1', 'invalid.example'))
    assert.throws(() => olog('describe', './workflow.ts'), /expected an AWS region/)
  }
})
