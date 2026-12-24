import { DatabaseSync } from 'node:sqlite'
import { calendar, ended, rooms, seats, slots } from '../model.ts'
import type { Booking, State } from '../model.ts'
export class Problem extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
export function openStore(path: string, demo = true, clock = () => new Date()) {
  const db = new DatabaseSync(path)
  db.exec(`PRAGMA busy_timeout=5000;
  PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS bookings(
    id INTEGER PRIMARY KEY AUTOINCREMENT, owner TEXT NOT NULL,
    day TEXT NOT NULL, slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 2),
    room INTEGER NOT NULL CHECK(room IN (0,1)), seat TEXT NOT NULL,
    UNIQUE(day,slot,room,seat), UNIQUE(owner,day,slot)
  );`)
  const insert = db.prepare('INSERT OR IGNORE INTO bookings(owner,day,slot,room,seat) VALUES(?,?,?,?,?)')
  // Stable sample occupancy, safe to run again on restart.
  if (demo) {
    db.exec('BEGIN IMMEDIATE')
    try {
      calendar(clock()).days.forEach((day) =>
        slots.forEach((_, slot) =>
          rooms.forEach((_, room) => {
            const n = Number(day.slice(-2)) + slot * 3 + room * 5
            seats.forEach((seat, i) => {
              if ((i * 7 + n + Math.floor(i / 8) * 3) % 17 < 4 + (n % 4))
                insert.run('demo-' + room + seat, day, slot, room, seat)
            })
          }),
        ),
      )
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function read(owner: string): State {
    const current = calendar(clock())
    const busy = db
      .prepare('SELECT day,slot,room,seat FROM bookings WHERE day BETWEEN ? AND ?')
      .all(current.days[0], current.days[6]) as State['busy']
    const mine = db
      .prepare('SELECT id,day,slot,room,seat FROM bookings WHERE owner=? ORDER BY day,slot')
      .all(owner) as Booking[]
    return { ...current, busy, mine }
  }
  function book(owner: string, input: unknown) {
    const { day, room, slot, seat } = (input ?? {}) as Booking
    const current = calendar(clock())
    if (
      !current.days.includes(day) ||
      !Number.isInteger(room) ||
      !rooms[room] ||
      !Number.isInteger(slot) ||
      !slots[slot] ||
      !seats.includes(seat)
    )
      throw new Problem(400, '预约参数无效，请刷新后重试')
    if (ended({ day, slot }, current)) throw new Problem(409, '该时段已结束')
    if (!insert.run(owner, day, slot, room, seat).changes) {
      if (db.prepare('SELECT 1 FROM bookings WHERE owner=? AND day=? AND slot=?').get(owner, day, slot))
        throw new Problem(409, '你在这个时段已有预约')
      throw new Problem(409, '座位刚被他人预约，请重新选座')
    }
    return read(owner)
  }
  function cancel(owner: string, id: number) {
    const b = db.prepare('SELECT day,slot FROM bookings WHERE id=? AND owner=?').get(id, owner) as
      Pick<Booking, 'day' | 'slot'> | undefined
    if (!b) throw new Problem(404, '未找到这条预约')
    if (ended(b, calendar(clock()))) throw new Problem(409, '已结束的预约无法取消')
    db.prepare('DELETE FROM bookings WHERE id=? AND owner=?').run(id, owner)
    return read(owner)
  }
  return { read, book, cancel, close: () => db.close() }
}
