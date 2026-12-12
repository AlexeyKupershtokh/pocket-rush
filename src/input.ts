import type { Controls } from './types'

const keys: Record<string, string> = {
  ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'drift', ShiftRight: 'drift', Space: 'use', KeyR: 'reset',
}

export class Input {
  private down = new Map<number | string, string>()
  private use = false
  private reset = false

  constructor(active: () => boolean) {
    window.addEventListener('keydown', e => {
      if (!active() || e.ctrlKey || e.metaKey || e.altKey || !(e.code in keys)) return
      e.preventDefault()
      if (!e.repeat) this.press(e.code, keys[e.code])
    })
    window.addEventListener('keyup', e => this.release(e.code))
    for (const pad of document.querySelectorAll<HTMLButtonElement>('[data-pad]')) {
      pad.addEventListener('pointerdown', e => {
        if (!active() || pad.disabled || e.button !== 0) return
        e.preventDefault()
        pad.setPointerCapture(e.pointerId)
        this.press(e.pointerId, pad.dataset.pad!)
      })
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
        pad.addEventListener(name, e => this.release(e.pointerId))
      }
      pad.addEventListener('contextmenu', e => e.preventDefault())
    }
  }

  private paint() {
    const actions = [...this.down.values()]
    document.querySelectorAll<HTMLElement>('[data-pad]').forEach(pad =>
      pad.classList.toggle('pressed', actions.includes(pad.dataset.pad!)))
  }

  private press(id: number | string, action: string) {
    this.down.set(id, action)
    if (action === 'use') this.use = true
    if (action === 'reset') this.reset = true
    this.paint()
  }

  private release(id: number | string) {
    if (this.down.delete(id)) this.paint()
  }

  clear() {
    this.down.clear()
    this.use = this.reset = false
    this.paint()
  }

  sample(): Controls {
    const actions = [...this.down.values()]
    const held = (action: string) => actions.includes(action)
    const control = {
      gas: held('gas'), brake: held('brake'), drift: held('drift'),
      steer: Number(held('right')) - Number(held('left')),
      use: this.use, reset: this.reset,
    }
    this.use = this.reset = false
    return control
  }
}
