<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import {
  BookOpen,
  CalendarDays,
  Clock3,
  MapPin,
  Armchair,
  Sun,
  Sunrise,
  Moon,
  Check,
  ChevronDown,
  Info,
  RefreshCw,
  ArrowRight,
  CalendarCheck2,
  Bookmark,
  DoorOpen,
  BookMarked,
  UserRound,
  TicketCheck,
  X,
  SlidersHorizontal,
} from 'lucide-vue-next'
import { slots, rooms, tags, seats, ended, type Booking, type State } from '../model'
import MapBridge from './MapBridge.vue'
import { apiBase, visitorHeaders } from './transport'
const data = ref<State>(),
  day = ref(''),
  slot = ref(0),
  room = ref(0),
  selected = ref(''),
  filter = ref('')
const mine = ref(false),
  pending = ref(false),
  error = ref(''),
  notice = ref(''),
  modal = ref<HTMLDialogElement>()
const action = ref<'rules' | 'book' | 'cancel'>('rules'),
  target = ref<Booking>()
const week = (s: string) => '周' + '日一二三四五六'[new Date(s).getUTCDay()]
const md = (s: string) => Number(s.slice(5, 7)) + '月' + Number(s.slice(8)) + '日'
const same = (b: Omit<Booking, 'id'>) => b.day === day.value && b.slot === slot.value
const occupied = computed(
  () => data.value?.busy.filter((b) => same(b) && b.room === room.value).map((b) => b.seat) || [],
)
const current = computed(() => data.value?.mine.find(same))
const free = computed(() =>
  seats.filter((s) => !occupied.value.includes(s) && (!filter.value || tags(s).includes(filter.value))),
)
const active = computed(() => data.value?.mine.filter((b) => !ended(b, data.value!)).length || 0)
const summary = computed(() => ({
  id: 0,
  day: day.value,
  slot: slot.value,
  room: room.value,
  seat: selected.value,
}))
watch([day, slot, room, filter], () => {
  selected.value = free.value[0] || ''
})
watch(free, (list) => {
  if (!list.includes(selected.value)) selected.value = list[0] || ''
})
watch(day, (d) => {
  if (d === data.value?.days[0] && slot.value < data.value.first) slot.value = data.value.first
})
let timer: ReturnType<typeof setTimeout>
function tell(msg: string) {
  notice.value = msg
  clearTimeout(timer)
  timer = setTimeout(() => (notice.value = ''), 3500)
}
function show(kind: typeof action.value, b?: Booking) {
  target.value = b
  action.value = kind
  modal.value?.showModal()
}
async function request(path: string, method = 'GET', body?: Booking) {
  const res = await fetch(apiBase + '/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Study': '1', ...visitorHeaders() },
    body: body ? JSON.stringify(body) : undefined,
  })
  const state = await res.json()
  if (!res.ok) throw Error(state.message)
  data.value = state
  if (!state.days.includes(day.value) || ended(summary.value, state)) {
    day.value = state.days[state.first === 3 ? 1 : 0]
    slot.value = state.first % 3
  }
  error.value = ''
}
async function refresh(silent = false) {
  if (pending.value) return
  pending.value = true
  try {
    await request('state')
    if (!silent) tell('座位信息已更新')
  } catch {
    error.value = '连接失败，请检查服务后重试'
  } finally {
    pending.value = false
  }
}
async function confirmAction() {
  if (pending.value || !target.value) return
  pending.value = true
  const b = target.value
  const book = action.value === 'book'
  try {
    if (book) await request('bookings', 'POST', b)
    else await request('bookings/' + b.id, 'DELETE')
    mine.value = true
    tell(book ? '预约成功，已为你保留 ' + b.seat + ' 座位' : '预约已取消，座位已释放')
  } catch (e) {
    tell((e as Error).message)
    try {
      await request('state')
    } catch {
      error.value = '网络异常，请刷新核对预约结果'
    }
  } finally {
    modal.value?.close()
    pending.value = false
  }
}
function navigate(toMine: boolean) {
  mine.value = toMine
  window.scrollTo(0, 0)
  refresh(true)
}
onMounted(() => refresh(true))
onBeforeUnmount(() => clearTimeout(timer))
</script>
<template>
  <header>
    <div class="wrap bar">
      <div class="brand">
        <span><BookOpen :size="24" /></span>拾光自习室
      </div>
      <nav>
        <button :class="{ on: !mine }" @click="navigate(false)">座位预约</button
        ><button :class="{ on: mine }" @click="navigate(true)">
          我的预约<i v-if="active">{{ active }}</i>
        </button>
      </nav>
      <button class="help" @click="show('rules')"><BookMarked />预约须知</button>
      <span class="user" title="本浏览器独立访客"><UserRound />访客同学</span>
    </div>
  </header>
  <main class="wrap">
    <section class="hero">
      <div>
        <h1>{{ mine ? '我的预约' : '选个好座，专注当下' }}</h1>
        <p>
          {{
            mine ? '在这里查看和管理本浏览器的自习预约。' : '提前安排自习时间，给自己留一段安静的时光。'
          }}
        </p>
      </div>
    </section>
    <div class="alert" v-if="error">{{ error }} <button @click="refresh()">重新加载</button></div>
    <template v-if="data">
      <div class="layout" v-if="!mine">
        <div class="left">
          <section class="card when">
            <div class="row">
              <h2><CalendarDays />选择时间</h2>
              <small>{{ day.slice(0, 4) }} 年 {{ Number(day.slice(5, 7)) }} 月</small>
            </div>
            <div class="days">
              <button
                v-for="(d, i) in data.days"
                :key="d"
                :disabled="!i && data.first === 3"
                :class="{ sel: day === d }"
                @click="day = d"
              >
                {{ i === 0 ? '今天' : i === 1 ? '明天' : week(d)
                }}<b>{{ d.slice(-5).replace('-', '/') }}</b>
              </button>
            </div>
            <div class="times">
              <button
                v-for="(s, i) in slots"
                :key="s.name"
                :disabled="day === data.days[0] && i < data.first"
                :class="{ sel: slot === i }"
                @click="slot = i"
              >
                <component :is="[Sunrise, Sun, Moon][i]" />{{ s.name }} <small>{{ s.time }}</small>
              </button>
            </div>
          </section>
          <section class="card map">
            <div class="row">
              <h2><Armchair />选择座位</h2>
              <label
                ><MapPin /><select aria-label="自习室" v-model="room">
                  <option v-for="(r, i) in rooms" :key="r" :value="i">
                    {{ r }} · {{ i + 3 }}F
                  </option></select
                ><ChevronDown
              /></label>
            </div>
            <div class="row tools">
              <div class="legend"><span>可选</span><span>已选</span><span>已占用</span></div>
              <label
                ><SlidersHorizontal /><select aria-label="座位偏好" v-model="filter">
                  <option value="">全部座位</option>
                  <option>靠窗</option>
                  <option>有电源</option>
                  <option>靠过道</option></select
                ><ChevronDown
              /></label>
            </div>
            <div class="floor">
              <div class="window">窗 户</div>
              <MapBridge
                :busy="occupied"
                :selected="selected"
                :filter="filter"
                @pick="selected = $event"
              />
              <div class="entrance"><DoorOpen />入口</div>
            </div>
            <div class="row foot">
              <span
                >当前可选 <strong>{{ free.length }}</strong> / 32 座</span
              ><button @click="refresh()" :disabled="pending"><RefreshCw />刷新座位</button>
            </div>
          </section>
        </div>
        <aside>
          <section class="card ticket">
            <h2><TicketCheck />预约信息</h2>
            <div class="ticketmain">
              <div>
                <small>已选座位</small><b>{{ selected || '—' }}</b>
              </div>
              <Armchair />
            </div>
            <div class="details">
              <p>
                <MapPin />自习室<b>{{ rooms[room] }} · {{ room + 3 }}F</b>
              </p>
              <p>
                <CalendarDays />日期<b>{{ md(day) }} {{ week(day) }}</b>
              </p>
              <p>
                <Clock3 />时段<b>{{ slots[slot].name }} {{ slots[slot].time }}</b>
              </p>
              <p>
                <Bookmark />设施<b>{{ selected ? tags(selected).join(' · ') || '标准座' : '—' }}</b>
              </p>
            </div>
            <button class="primary" v-if="current" @click="navigate(true)">
              已有预约，去查看<ArrowRight />
            </button>
            <button
              class="primary"
              v-else
              :disabled="pending || !selected || !!error"
              @click="show('book', summary)"
            >
              {{ selected ? '立即预约' : '暂无匹配座位' }}<ArrowRight />
            </button>
          </section>
          <section class="card tips">
            <h3><Info />温馨提示</h3>
            <ul>
              <li>可预约含今天在内的 7 天座位。</li>
              <li>同一时段只能预约一个座位。</li>
              <li>行程有变，请及时取消预约。</li>
            </ul>
          </section>
        </aside>
      </div>
      <section class="card records" v-else>
        <div class="row">
          <h2><CalendarCheck2 />预约记录</h2>
          <button class="link" @click="navigate(false)">继续选座<ArrowRight /></button>
        </div>
        <div v-if="!data.mine.length" class="empty">
          <CalendarDays />
          <h3>还没有预约</h3>
          <p>选一个合适的时间，开始第一次自习吧。</p>
          <button class="primary" @click="navigate(false)">去选座</button>
        </div>
        <article v-for="b in data.mine" :key="b.id">
          <strong>{{ b.seat }}</strong>
          <div>
            <h3>{{ rooms[b.room] }} · {{ b.room + 3 }}F</h3>
            <small
              >{{ b.day }} {{ week(b.day) }}　{{ slots[b.slot].name }} {{ slots[b.slot].time }}</small
            >
          </div>
          <small v-if="ended(b, data)">已结束</small>
          <template v-else
            ><span>已预约</span><button @click="show('cancel', b)">取消预约</button></template
          >
        </article>
        <p class="note">预约与本浏览器的访客身份关联，清除网站数据后将无法管理原预约。</p>
      </section>
    </template>
    <p v-else-if="!error">正在读取座位信息…</p>
  </main>
  <dialog ref="modal" @click.self="modal?.close()">
    <div class="card">
      <div class="row">
        <h2>{{ action === 'rules' ? '预约须知' : action === 'book' ? '确认预约' : '取消预约' }}</h2>
        <button aria-label="关闭" @click="modal?.close()"><X /></button>
      </div>
      <template v-if="action === 'rules'"
        ><p>
          按北京时间开放今天及之后 6 天的座位，时段结束前可预约或取消。进行中的时段只可使用剩余时间。
        </p>
        <p>
          同一时段限约一座。切换日期、时段、自习室或偏好时，会自动选中首个匹配的空座。请核对座号后确认。
        </p>
        <p>访客身份保存在浏览器中。请用同一浏览器管理预约，离开前带走个人物品。</p>
        <button class="primary" @click="modal?.close()">知道了</button></template
      >
      <template v-else-if="target"
        ><p>{{ target.day }}　{{ slots[target.slot].name }} {{ slots[target.slot].time }}</p>
        <h3>{{ rooms[target.room] }} · {{ target.room + 3 }}F　{{ target.seat }} 座</h3>
        <p>
          {{
            action === 'book'
              ? '请核对时间和座位，确认后即可在「我的预约」查看。'
              : '取消后该座位将立即开放给其他同学。'
          }}
        </p>
        <button
          :disabled="pending"
          class="primary"
          :class="{ danger: action === 'cancel' }"
          @click="confirmAction"
        >
          <Check />{{ action === 'book' ? '确认预约' : '确认取消' }}
        </button></template
      >
    </div>
  </dialog>
  <div v-if="notice" role="status">{{ notice }}</div>
</template>
