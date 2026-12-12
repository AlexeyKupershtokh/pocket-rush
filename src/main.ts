import './base.css'
import './game.css'
import { AudioFX } from './audio'
import { Input } from './input'
import { icon, type Icon } from './icons'
import { formatTime, get, items, paintMenu, read, save, tracks } from './ui'
import type { Game } from './game'
import type { Race } from './race'
import type { Level, Item } from './types'

paintMenu()
const audio = new AudioFX()
const input = new Input(() => mode === 'race' || mode === 'loading')
const modal = get<HTMLDialogElement>('modal')
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-track], [data-level]')
let mode: 'menu' | 'loading' | 'race' | 'paused' | 'results' = 'menu'
let game: Game | undefined
let level: Level = read('level') === 'hard' ? 'hard' : 'normal'
let track = tracks[Number(read('track'))] ? Number(read('track')) : 0
let muted = read('muted') === 'true'
let dismiss = () => modal.close()

function select() {
  audio.unlock()
  audio.select()
}

function updateMenu() {
  for (const button of buttons) {
    const data = button.dataset
    const chosen = data.track !== undefined ? Number(data.track) === track : data.level === level
    button.setAttribute('aria-pressed', String(chosen))
    if (data.track !== undefined) {
      const personal = button.querySelector<HTMLElement>('.personal')!
      const best = Number(read('best:' + data.track + ':' + level))
      personal.hidden = !(best > 0 && Number.isFinite(best))
      if (!personal.hidden) personal.querySelector('time')!.textContent = formatTime(best)
    }
  }
}

for (const button of buttons) {
  button.onclick = () => {
    select()
    if (button.dataset.track !== undefined) {
      track = Number(button.dataset.track)
      save('track', String(track))
    } else {
      level = button.dataset.level as Level
      save('level', level)
    }
    updateMenu()
  }
}
updateMenu()

function tool(id: string, symbol: Icon, text: string) {
  const button = get(id)
  button.title = text
  button.setAttribute('aria-label', text)
  button.innerHTML = icon(symbol)
}

function syncSound() {
  audio.setEnabled(!muted)
  tool('sound', muted ? 'mute' : 'volume', muted ? 'Включить звук' : 'Выключить звук')
}
syncSound()
get('sound').onclick = () => {
  muted = !muted
  save('muted', String(muted))
  syncSound()
  if (!muted) select()
}

let notification: number
function toast(message: string) {
  get('toast').textContent = message
  clearTimeout(notification)
  notification = window.setTimeout(() => { get('toast').textContent = '' }, 3000)
}

get('full').hidden = !document.fullscreenEnabled
get('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch { toast('Браузер заблокировал полноэкранный режим') }
}
document.addEventListener('fullscreenchange', () => {
  const full = !!document.fullscreenElement
  tool('full', full ? 'collapse' : 'expand', full ? 'Выйти из полноэкранного режима' : 'На весь экран')
})

function dialog(title: string, html: string, onClose = () => modal.close()) {
  dismiss = onClose
  get('modal-title').textContent = title
  get('modal-content').innerHTML = html
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
  modal.querySelector<HTMLButtonElement>('.primary')?.focus({preventScroll:true})
}
modal.oncancel = e => { e.preventDefault(); dismiss() }
get('close').onclick = () => dismiss()

const primary = (label: string) => `<button class="primary" id="confirm">${label}${icon('arrows')}</button>`
const action = (id: string, label: string) => `<button class="secondary" id="${id}">${label}</button>`
const menuButton = action('menu-button', 'К выбору трассы')

function help() {
  select()
  const touch = matchMedia('(pointer:coarse)').matches
  const keys = touch
    ? '<p>Зажми двойную стрелку вверх для разгона. Рули стрелками слева. Кнопка со стрелками вниз включает тормоз и задний ход. Нажми на значок бонуса, чтобы его применить.</p>'
    : `<div class="bindings">
        <span><kbd>↑</kbd> / <kbd>W</kbd> Газ</span>
        <span><kbd>↓</kbd> / <kbd>S</kbd> Тормоз и назад</span>
        <span><kbd>←</kbd> <kbd>→</kbd> / <kbd>A</kbd> <kbd>D</kbd> Руль</span>
        <span><kbd>Пробел</kbd> Бонус</span>
        <span><kbd>Shift</kbd> Дрифт</span>
        <span><kbd>R</kbd> На центр трассы</span>
        <span><kbd>Esc</kbd> Пауза</span>
        <span><kbd>M</kbd> Звук</span>
      </div>`
  dialog('Как играть', `<div class="guide">
    <p>Твоя машина — красная №7. Финишируй первым после трёх кругов. Машина сама следует изгибам дороги. Держись ближе к внутреннему краю поворота, чтобы обгонять.</p>
    ${keys}
    <p>На скорости удерживай дрифт и поворачивай полсекунды. Отпусти дрифт для рывка. Объезжай конусы и масло, наезжай на стрелки ускорения.</p>
    <h3>Собирай кубики с вопросом</h3>
    <div class="powers">${(Object.keys(items) as Item[]).map(id => `<div class="${id}">${icon(id)}<div><b>${items[id].name}</b><p>${items[id].info}</p></div></div>`).join('')}</div>
    </div>${primary('Понятно')}`, () => {
      if (mode === 'paused') pausePanel()
      else modal.close()
    })
  get('confirm').onclick = dismiss
}
get('help').onclick = help

function leave() {
  mode = 'menu'
  modal.close()
  input.clear()
  game?.dispose()
  game = undefined
  get('game').hidden = get('loading').hidden = get('pause').hidden = true
  get('menu').hidden = get('help').hidden = false
  updateMenu()
  get('app').classList.remove('playing')
  get('start').focus({preventScroll:true})
}

function resume() {
  if (!game || mode !== 'paused') return
  modal.close()
  audio.unlock()
  mode = 'race'
  game.resume()
}

function pausePanel() {
  dialog('Пауза', `<p class="course-info">${tracks[track]} · ${level === 'hard' ? 'Сложная' : 'Обычная'}</p>
    ${primary('Продолжить')}${action('restart','Начать заново')}${action('guide','Как играть')}${menuButton}`, resume)
  get('guide').onclick = help
  get('confirm').onclick = resume
  get('restart').onclick = start
  get('menu-button').onclick = leave
}

function pause() {
  if (!game || mode !== 'race' || game.race.cars[0].finish !== null) return
  game.pause()
  mode = 'paused'
  pausePanel()
}
get('pause').onclick = pause
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })

function results(race: Race) {
  mode = 'results'
  input.clear()
  const player = race.cars[0]
  const time = player.finish!
  const key = 'best:' + track + ':' + level
  const prev = Number(read(key))
  const record = !(prev > 0) || time < prev
  if (record) save(key, String(time))
  const table = [...race.cars].sort((a,b) => a.place - b.place).map(c => `
    <div class="row ${c.id === 0 ? 'me' : ''}">
      <b>${c.place}</b><span style="background:#${c.color.toString(16).padStart(6,'0')}"></span>${c.name}
      <time>${c.finish ? formatTime(c.finish) : 'На трассе'}</time>
    </div>`).join('')
  dialog(player.place === 1 ? 'Победа!' : player.place + '-е место',
    `<p class="course-info">${tracks[track]} · ${level === 'hard' ? 'Сложная' : 'Обычная'}</p>
    <div class="standings">${table}</div>
    <div class="best">${icon('trophy')}${record ? 'Новый рекорд!' : 'Личный рекорд'} <b>${formatTime(record ? time : prev)}</b></div>
    ${primary('Ещё заезд')}${menuButton}`, leave)
  get('confirm').onclick = start
  get('menu-button').onclick = leave
}

function failed(error: unknown) {
  console.error(error)
  leave()
  const message = error instanceof Error && error.message === 'WebGL2'
    ? 'Для игры нужен WebGL 2. Проверь аппаратное ускорение в настройках браузера или открой игру в другом браузере.'
    : 'Не получилось отобразить трассу. Попробуй запустить заезд заново или обнови страницу.'
  dialog('Ошибка запуска', `<p class="guide">${message}</p>${primary('В меню')}`)
  get('confirm').onclick = dismiss
}

async function start() {
  if (mode === 'loading') return
  mode = 'loading'
  modal.close()
  input.clear()
  audio.unlock()
  get('loading').hidden = false
  get('app').classList.add('playing')
  get('game').hidden = false
  get('menu').hidden = get('help').hidden = true
  get('pause').hidden = false
  try {
    const { Game } = await import('./game')
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    game?.dispose()
    game = undefined
    game = new Game(track, level, input, audio, results, failed)
    game.start()
    get('loading').hidden = true
    mode = 'race'
    if (document.hidden) pause()
  } catch (e) { failed(e) }
}
get('start').onclick = start

window.addEventListener('keydown', e => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || mode === 'loading') return
  if (e.code === 'KeyM') { get('sound').click(); return }
  if (modal.open) return
  if (mode === 'race' && (e.code === 'Escape' || e.code === 'KeyP')) {
    e.preventDefault()
    pause()
  } else if (mode === 'menu' && e.code === 'Enter' && document.activeElement === document.body) {
    e.preventDefault()
    void start()
  }
})
