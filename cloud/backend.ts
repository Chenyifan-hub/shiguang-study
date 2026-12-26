import { calendar, ended, rooms, slots, seats } from '../model.ts'
import type { Booking } from '../model.ts'

interface Statement {
  bind(...args: (string | number)[]): Statement
  run(): Promise<{ meta: { changes: number } }>
  first(): Promise<Booking | null>
}
interface Database {
  prepare(sql: string): Statement
  batch(args: Statement[]): Promise<{ results: Booking[] }[]>
}
type Selection = Omit<Booking, 'id'>
function sample({ day, room, slot, seat }: Selection) {
  const i = seats.indexOf(seat)
  const n = Number(day.slice(-2)) + slot * 3 + room * 5
  return (i * 7 + n + Math.floor(i / 8) * 3) % 17 < 4 + (n % 4)
}
export async function api(req: Request, db: Database) {
  const path = new URL(req.url).pathname
  const pages = req.headers.get('Origin') === 'https://chenyifan-hub.github.io'
  const cookie = pages
    ? req.headers
        .get('X-Visitor')
        ?.match(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/)?.[0]
    : req.headers
        .get('cookie')
        ?.match(/(?:^|; *)sg=([a-f0-9-]{36})(?:;|$)/)?.[1]
  const user = cookie || crypto.randomUUID()
  const headers = new Headers({ 'Cache-Control': 'private, no-store' })
  if (pages && !cookie)
    return Response.json({ message: '访客身份无效' }, { status: 403 })
  if (!cookie)
    headers.set(
      'Set-Cookie',
      'sg=' +
        user +
        '; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=31536000',
    )
  const fail = (status: number, message: string) =>
    Response.json({ message }, { headers, status })
  const c = calendar(new Date())
  const { days } = c
  let status = 200
  if (req.method !== 'GET' || path !== '/api/state') {
    if (!cookie || req.headers.get('X-Study') !== '1')
      return fail(403, '请刷新页面获取访客身份')
    if (req.method === 'POST' && path === '/api/bookings') {
      if (Number(req.headers.get('content-length')) > 2048)
        return fail(413, '请求过长')
      const raw = await req.text()
      if (raw.length > 2048) return fail(413, '请求过长')
      let input: Selection
      try {
        input = JSON.parse(raw) || {}
      } catch {
        return fail(400, '请求格式有误')
      }
      const { day, slot, room, seat } = input
      if (
        !days.includes(day) ||
        !Number.isInteger(room) ||
        !rooms[room] ||
        !Number.isInteger(slot) ||
        !slots[slot] ||
        !seats.includes(seat)
      )
        return fail(400, '预约参数无效，请刷新后重试')
      if (ended(input, c)) return fail(409, '该时段已结束')
      if (sample(input)) return fail(409, '座位已占用，请重新选座')
      const inserted = await db
        .prepare(
          'INSERT OR IGNORE INTO bookings(owner,day,slot,room,seat) VALUES(?,?,?,?,?)',
        )
        .bind(user, day, slot, room, seat)
        .run()
      if (!inserted.meta.changes) {
        const mine = await db
          .prepare('SELECT id FROM bookings WHERE owner=? AND day=? AND slot=?')
          .bind(user, day, slot)
          .first()
        return fail(
          409,
          mine ? '你在这个时段已有预约' : '座位刚被他人预约，请重新选座',
        )
      }
      status = 201
    } else if (req.method === 'DELETE' && /^\/api\/bookings\/\d+$/.test(path)) {
      const id = Number(path.split('/').pop())
      if (!Number.isSafeInteger(id)) return fail(404, '未找到这条预约')
      const b = await db
        .prepare('SELECT day,slot FROM bookings WHERE id=? AND owner=?')
        .bind(id, user)
        .first()
      if (!b) return fail(404, '未找到这条预约')
      if (ended(b, c)) return fail(409, '已结束的预约无法取消')
      const removed = await db
        .prepare('DELETE FROM bookings WHERE id=? AND owner=?')
        .bind(id, user)
        .run()
      if (!removed.meta.changes) return fail(404, '未找到这条预约')
    } else return fail(404, '接口不存在')
  }
  const [all, personal] = await db.batch([
    db
      .prepare(
        'SELECT day,slot,room,seat FROM bookings WHERE day BETWEEN ? AND ?',
      )
      .bind(days[0], days[6]),
    db
      .prepare(
        'SELECT id,day,slot,room,seat FROM bookings WHERE owner=? ORDER BY day,slot',
      )
      .bind(user),
  ])
  const busy: Selection[] = [...all.results]
  days.forEach((day) =>
    slots.forEach((_, slot) =>
      rooms.forEach((_, room) =>
        seats.forEach((seat) => {
          const b = { day, slot, room, seat }
          if (sample(b)) busy.push(b)
        }),
      ),
    ),
  )
  return Response.json(
    { ...c, busy, mine: personal.results },
    { status, headers },
  )
}
