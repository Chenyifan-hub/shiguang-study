// Run with npm run verify. An isolated service and database leave user bookings intact.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const temp = mkdtempSync(join(tmpdir(), 'sg-test-'))
const port = process.env.TEST_PORT || '14317'
const url = 'http://127.0.0.1:' + port
let server
async function boot() {
  server = spawn(process.execPath, ['server/start.ts'], {
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: port,
      DEMO: '0',
      DB_FILE: join(temp, 'isolated.db'),
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('Server failed')
    }),
  ])
}
async function stop() {
  if (server && server.exitCode === null && !server.killed) {
    const done = once(server, 'exit')
    server.kill()
    await done
  }
}
const get = (cookie = '') => fetch(url + '/api/state', { headers: { cookie } })
const write = (cookie, b, id) =>
  fetch(url + '/api/bookings' + (id ? '/' + id : ''), {
    method: id ? 'DELETE' : 'POST',
    headers: { cookie, 'X-Study': '1' },
    body: b,
  })
try {
  await boot()
  const users = await Promise.all([get(), get()])
  const cookies = users.map((r) => r.headers.get('set-cookie').split(';')[0])
  const day = (await users[0].json()).days[1]
  const body = JSON.stringify({ day, slot: 1, room: 1, seat: 'C01' })
  assert.equal((await write('', body)).status, 403)
  assert.equal((await write(cookies[0], '{')).status, 400)
  const replies = await Promise.all(cookies.map((c) => write(c, body)))
  assert.deepEqual(replies.map((r) => r.status).sort(), [201, 409])
  const win = replies.findIndex((r) => r.status === 201)
  const { id } = (await replies[win].json()).mine[0]
  await stop()
  await boot()
  assert.equal((await (await get(cookies[win])).json()).mine[0].id, id)
  assert.equal((await write(cookies[1 - win], null, id)).status, 404)
  assert.equal((await write(cookies[win], null, id)).status, 200)
  assert.equal((await write(cookies[1 - win], body)).status, 201)
  console.log(
    'PASS: session, invalid JSON, simultaneous requests, restart persistence, ownership, cancellation, rebooking',
  )
} finally {
  await stop()
  rmSync(temp, { recursive: true, force: true })
}
