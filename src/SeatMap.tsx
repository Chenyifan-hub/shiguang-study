import { seats, tags } from '../model'
export type MapProps = { busy: string[]; selected: string; filter: string; onPick: (s: string) => void }
export default function SeatMap({ busy, selected, filter, onPick }: MapProps) {
  return (
    <div className="grid" aria-label="座位图">
      {seats.map((s) => {
        const taken = busy.includes(s)
        const dim = !!filter && !tags(s).includes(filter)
        const chosen = selected === s
        const desc = taken ? '已占用' : tags(s).join(' ') || '标准座'
        return (
          <button
            key={s}
            title={s + ' ' + desc}
            aria-label={s + ' ' + desc}
            disabled={taken || dim}
            aria-pressed={chosen}
            onClick={() => onPick(s)}
            className={taken ? 'taken' : dim ? 'dim' : chosen ? 'chosen' : ''}
          >
            {s}
            {chosen && <span>✓</span>}
          </button>
        )
      })}
    </div>
  )
}
