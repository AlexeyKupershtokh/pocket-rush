import { icon, type Icon } from './icons'
import type { Item } from './types'

export const tracks = ['Мастерская', 'Лазурный берег', 'Ночной город', 'Перевал']
export const items = {
  boost: { name: 'Турбо', info: 'Две секунды ускорения' },
  pulse: { name: 'Импульс', info: 'Замедляет соперников рядом' },
  shield: { name: 'Щит', info: 'Пять секунд защиты от атак и ловушек' },
  slime: { name: 'Липучка', info: 'Оставляет липкую ловушку позади' },
} satisfies Record<Item, { name: string; info: string }>

export function read(key: string) {
  try { return localStorage.getItem('pr:' + key) } catch { return null }
}
export function save(key: string, value: string) {
  try { localStorage.setItem('pr:' + key, value) } catch { /* Private sessions can play without a save. */ }
}

export const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

export function formatTime(s: number) {
  const ticks = Math.floor(s * 100)
  const pad = (n: number) => String(n).padStart(2, '0')
  return Math.floor(ticks / 6000) + ':' + pad(Math.floor(ticks / 100) % 60) + '.' + pad(ticks % 100)
}

export function paintMenu() {
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach(el => {
    el.innerHTML = icon(el.dataset.icon as Icon)
  })
  document.querySelector('.tracks')!.innerHTML = tracks.map((title, i) => `
    <button class="track" data-track="${i}" aria-pressed="${i === 0}">
      <span class="track-art"><img alt="" src="./track-${i}.webp" /></span>
      <span class="tick">${icon('check')}</span>
      <span class="personal" hidden>${icon('trophy')}<time></time></span>
      <span class="caption">${title}</span>
    </button>`).join('')
}
