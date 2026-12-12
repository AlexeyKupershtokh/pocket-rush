import { Vector3, type PerspectiveCamera } from 'three'
import { icon } from './icons'
import { formatTime, get, items } from './ui'
import type { Item, RaceEvent, State, Track } from './types'

class MapView {
  private canvas = get<HTMLCanvasElement>('map')
  private ctx = this.canvas.getContext('2d')!
  private base = document.createElement('canvas')
  private scale: number
  private cx: number
  private cz: number

  constructor(track: Track) {
    const { width, height } = this.canvas
    this.base.width = width
    this.base.height = height
    const ctx = this.base.getContext('2d')!
    const pts = Array.from({ length: 300 }, (_, i) => track.at(track.length * i / 300).pos)
    const xx = pts.map(p => p.x), zz = pts.map(p => p.z)
    const xMin = Math.min(...xx), zMin = Math.min(...zz)
    const xMax = Math.max(...xx), zMax = Math.max(...zz)
    this.scale = Math.min((width - 72) / (xMax - xMin), (height - 72) / (zMax - zMin))
    this.cx = (width - (xMin + xMax) * this.scale) * 0.5
    this.cz = (height - (zMin + zMax) * this.scale) * 0.5
    ctx.beginPath()
    for (const p of pts) ctx.lineTo(this.cx + p.x * this.scale, this.cz + p.z * this.scale)
    ctx.closePath()
    ctx.lineJoin = 'round'
    ctx.lineWidth = 25
    ctx.strokeStyle = '#091027de'
    ctx.stroke()
    ctx.lineWidth = 12
    ctx.strokeStyle = '#e0edff'
    ctx.stroke()
    ctx.fillStyle = '#ffca00'
    ctx.fillRect(this.cx - 14, this.cz - 4, 28, 8)
  }

  draw(state: State) {
    const ctx = this.ctx
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    ctx.drawImage(this.base, 0, 0)
    for (let i = state.cars.length - 1; i >= 0; i--) {
      const c = state.cars[i]
      if (i && c.finish !== null) continue
      ctx.beginPath()
      ctx.arc(this.cx + c.pos.x * this.scale, this.cz + c.pos.z * this.scale, i ? 12 : 17, 0, Math.PI * 2)
      ctx.fillStyle = '#' + c.color.toString(16).padStart(6, '0')
      ctx.fill()
      ctx.strokeStyle = i ? '#08112b' : '#fff'
      ctx.lineWidth = i ? 5 : 6
      ctx.stroke()
    }
  }
}

function label(id: string, value: string) {
  const el = get(id)
  if (value !== el.textContent) el.textContent = value
}

const notices = {
  boost: 'Турбо!', hit: 'Удар!', pulse: 'Импульс!', shield: 'Щит!',
  slime: 'Ловушка!', pickup: '', lap: '', finish: '',
}

export class Hud {
  private map: MapView
  private item?: Item | null
  private until = 0
  private point = new Vector3()
  private note = ''
  private lastCount = ''
  private touch = matchMedia('(pointer:coarse)')

  constructor(track: Track) {
    this.map = new MapView(track)
    label('count', '')
    get('hud').className = ''
  }

  update(state: State, camera: PerspectiveCamera, countdown: number, events: RaceEvent[]) {
    const car = state.cars[0]
    const t = state.time
    label('rank', String(car.place))
    label('lap', String(car.lap))
    label('time', formatTime(car.finish ?? t))
    label('kmh', Math.round(Math.abs(car.speed) * 3.6).toString())
    const hud = get('hud')
    hud.classList.toggle('turbo', car.boost > 0)
    hud.classList.toggle('leading', car.place === 1)
    get('speed-bar').style.transform = 'scaleX(' + Math.min(Math.abs(car.speed) / 47, 1) + ')'
    const count = countdown > 0 ? Math.ceil(countdown).toString() : t < .7 ? 'Старт!' : car.finish ? 'Финиш!' : ''
    if (this.lastCount !== count) {
      this.lastCount = count
      label('count', count)
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        get('count').animate([{scale:'1.4',opacity:0}, {scale:'1',opacity:1}], {duration:155})
      }
    }
    const showHint = !car.finish && (countdown > 0 || (t > .8 && car.s < 2 && car.speed < 3))
    const instructions = this.touch.matches ? 'Удерживай ↑↑ для разгона' : '↑ Газ   •   ← → Руль   •   Shift Дрифт   •   Пробел Бонус'
    label('hint', showHint ? instructions : '')
    const marker = get('driver')
    marker.hidden = t > 2.7
    if (!marker.hidden) {
      this.point.copy(car.pos)
      this.point.y += 1.65
      this.point.project(camera)
      marker.style.left = (this.point.x + 1) * 50 + '%'
      marker.style.top = (1 - this.point.y) * 50 + '%'
    }

    if (this.item !== car.item) {
      this.item = car.item
      const power = get<HTMLButtonElement>('power')
      power.disabled = !car.item
      power.className = car.item || ''
      const name = car.item ? items[car.item].name : ''
      get('item-icon').innerHTML = car.item ? icon(car.item) : '?'
      label('item-name', name)
      power.setAttribute('aria-label', name ? 'Применить ' + name : 'Нет бонуса')
    }

    for (const event of events) {
      if (event.id || event.type === 'finish') continue
      this.note = event.type === 'lap' ? (car.lap === 3 ? 'Последний круг!' : 'Круг 2 / 3') :
        event.type === 'pickup' && car.item ? items[car.item].name : notices[event.type]
      this.until = t + (event.type === 'lap' ? 1.4 : .82)
    }
    label('notice', this.until > t && !count ? this.note : '')
    this.map.draw(state)
  }
}
