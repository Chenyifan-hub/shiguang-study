import { it, expect, beforeEach, afterEach } from 'vitest'
import { openStore } from '../server/core'
import { calendar, ended, tags } from '../model'
let db: ReturnType<typeof openStore>
let now: Date
const b = { day: '2027-01-01', room: 0, slot: 0, seat: 'A01' }
beforeEach(() => {
  now = new Date('2026-12-31T21:00:00+08:00')
  db = openStore(':memory:', false, () => now)
})
afterEach(() => db.close())
it('北京时间跨年并正确判断结束边界', () => {
  const c = calendar(now)
  expect(c.days[6]).toBe('2027-01-06')
  expect(c.first).toBe(2)
  expect(ended(b, c)).toBe(false)
  expect(calendar(new Date(+now + 3600000)).first).toBe(3)
  expect(tags('A05')).toEqual(['靠窗', '有电源', '靠过道'])
})
it('座位唯一，访客也不可同时预约两间房', () => {
  expect(db.book('a', b).mine).toHaveLength(1)
  expect(db.read('b').mine).toEqual([])
  expect(() => db.book('b', b)).toThrow('座位刚被他人预约')
  expect(() => db.book('a', { ...b, room: 1 })).toThrow('已有预约')
  expect(db.book('b', { ...b, room: 1 }).busy).toHaveLength(2)
})
it('取消验证归属，取消后可重新分配', () => {
  const id = db.book('a', b).mine[0].id
  expect(() => db.cancel('b', id)).toThrow('未找到')
  expect(db.cancel('a', id).busy).toHaveLength(0)
  expect(db.book('b', b).mine[0].id).toBeGreaterThan(id)
})
it('已结束的记录保留，不可取消或补约', () => {
  const id = db.book('a', b).mine[0].id
  now = new Date('2027-01-01T12:00:00+08:00')
  expect(() => db.cancel('a', id)).toThrow('已结束')
  expect(() => db.book('b', b)).toThrow('已结束')
})
it.each([
  null,
  { ...b, seat: 'Z00' },
  { ...b, day: '2027-01-07' },
  { ...b, slot: '2' },
  { ...b, room: 3 },
])('拒绝非法输入 %j', (input) => {
  expect(() => db.book('a', input)).toThrow('参数无效')
})
it('样例座位不属于访客', () => {
  const demo = openStore(':memory:', true)
  expect(demo.read('me').busy.length).toBeGreaterThan(0)
  expect(demo.read('me').mine).toHaveLength(0)
  demo.close()
})
