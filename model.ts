export const rooms = ['静谧阅览室', '共享研习室']
export const slots = [
  { name: '上午', time: '08:00 – 12:00', end: 12 },
  { name: '下午', time: '13:00 – 17:00', end: 17 },
  { name: '晚上', time: '18:00 – 22:00', end: 22 },
]
export const seats = Array.from(
  { length: 32 },
  (_, i) => 'ABCD'[Math.floor(i / 8)] + '0' + ((i % 8) + 1),
)
export function tags(s: string) {
  return [
    s.startsWith('A') ? '靠窗' : '',
    /[1256]$/.test(s) ? '有电源' : '',
    /[45]$/.test(s) ? '靠过道' : '',
  ].filter(Boolean)
}
export type Booking = { id: number; day: string; room: number; slot: number; seat: string }
export type State = { days: string[]; first: number; busy: Omit<Booking, 'id'>[]; mine: Booking[] }
export function calendar(now: Date) {
  const local = new Date(+now + 8 * 3600000)
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(+local + i * 86400000).toISOString().slice(0, 10),
  )
  const next = slots.findIndex((s) => s.end > local.getUTCHours())
  return { days, first: next < 0 ? 3 : next }
}
export function ended(b: Pick<Booking, 'day' | 'slot'>, state: Pick<State, 'days' | 'first'>) {
  return b.day < state.days[0] || (b.day === state.days[0] && b.slot < state.first)
}
