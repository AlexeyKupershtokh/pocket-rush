import type { Driver, RaceEvent } from './types'

interface Output {
  ctx: AudioContext
  bus: GainNode
  noise: AudioBuffer
}

function createMotor({ ctx, bus, noise }: Output) {
  const rpm = ctx.createOscillator()
  rpm.type = 'sawtooth'
  rpm.frequency.value = 57
  const exhaust = ctx.createBiquadFilter()
  exhaust.type = 'lowpass'
  exhaust.Q.value = 0.4
  const volume = ctx.createGain()
  volume.gain.value = 0
  rpm.connect(exhaust).connect(volume).connect(bus)

  // A quiet second harmonic keeps the engine audible on phone speakers.
  const overtone = ctx.createOscillator()
  overtone.type = 'triangle'
  overtone.frequency.value = 114
  const blend = ctx.createGain()
  blend.gain.value = 0.33
  overtone.connect(blend).connect(volume)

  const tires = ctx.createBufferSource()
  tires.buffer = noise
  tires.loop = true
  const surface = ctx.createBiquadFilter()
  surface.type = 'bandpass'
  surface.Q.value = 1.7
  const hiss = ctx.createGain()
  hiss.gain.value = 0
  tires.connect(surface).connect(hiss).connect(bus)
  const sources = [rpm, overtone, tires]
  for (const source of sources) source.start()

  return {
    drive(car: Driver, gas: boolean) {
      const now = ctx.currentTime
      const speed = Math.abs(car.speed)
      const throttle = gas && !car.stun
      const slide = Math.abs(car.drift)
      // Let the pitch settle slightly on each upshift.
      const gear = speed > 31 ? 3 : speed > 22 ? 2 : speed > 13 ? 1 : 0
      const pitch = 57 + speed * 5 - gear * 37 + (throttle ? 12 : 0)
      rpm.frequency.setTargetAtTime(pitch, now, 0.065)
      overtone.frequency.setTargetAtTime(pitch * 2.013, now, 0.07)
      exhaust.frequency.setTargetAtTime(270 + speed * 12 + (throttle ? 190 : 0), now, 0.08)
      volume.gain.setTargetAtTime((throttle ? 0.056 : 0.024) + speed * 0.00055, now, 0.04)
      surface.frequency.setTargetAtTime(520 + slide * 1450 + (car.boost ? 850 : 0), now, 0.05)
      hiss.gain.setTargetAtTime(speed * 0.001 + slide * 0.14 + (car.boost ? 0.04 : 0), now, 0.04)
    },
    stop() {
      for (const source of sources) source.stop(ctx.currentTime + 0.12)
    },
  }
}

export class AudioFX {
  private ctx?: AudioContext
  private noise?: AudioBuffer
  private bus?: GainNode
  private motor?: ReturnType<typeof createMotor>
  private enabled = true
  private lastHit = -1

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    if (!enabled) this.stop()
  }

  // Only called from a pointer or keyboard gesture, never during page load.
  unlock() {
    if (!this.enabled || typeof window === 'undefined') return
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const Audio = window.AudioContext ??
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Audio) return
        const ctx = new Audio()
        const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
        const samples = noise.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
        this.ctx = ctx
        this.noise = noise
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    } catch {
      // The game remains playable when browser policy blocks audio.
    }
  }

  private output(): Output | undefined {
    const { ctx, noise } = this
    if (!this.enabled || !ctx || !noise || ctx.state === 'closed') return
    if (!this.bus) {
      this.bus = ctx.createGain()
      this.bus.gain.value = 0.78
      this.bus.connect(ctx.destination)
    }
    return { ctx, noise, bus: this.bus }
  }

  private tone(hz: number, duration: number, level: number, delay = 0, endHz = hz, type: OscillatorType = 'triangle') {
    const out = this.output()
    if (!out) return
    const { ctx, bus } = out
    const start = ctx.currentTime + delay
    const tone = ctx.createOscillator()
    tone.type = type
    tone.frequency.setValueAtTime(hz, start)
    tone.frequency.exponentialRampToValueAtTime(endHz, start + duration)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0, start)
    env.gain.linearRampToValueAtTime(level, start + 0.006)
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    tone.connect(env).connect(bus)
    tone.start(start)
    tone.stop(start + duration)
  }

  private burst(hz: number, endHz: number, duration: number, level: number) {
    const out = this.output()
    if (!out) return
    const { ctx, noise, bus } = out
    const start = ctx.currentTime
    const source = ctx.createBufferSource()
    source.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(hz, start)
    filter.frequency.exponentialRampToValueAtTime(endHz, start + duration)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0, start)
    env.gain.linearRampToValueAtTime(level, start + 0.018)
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    source.connect(filter).connect(env).connect(bus)
    source.start(start)
    source.stop(start + duration)
  }

  select() {
    this.tone(620, 0.1, 0.11, 0, 960)
  }

  countdown(number: number) {
    if (number > 0) this.tone(494, 0.28, 0.21)
    else {
      this.tone(988, 0.52, 0.19)
      this.tone(1480, 0.37, 0.08)
    }
  }

  drive(player: Driver, gas: boolean) {
    if (!this.motor) {
      const out = this.output()
      if (!out) return
      this.motor = createMotor(out)
    }
    this.motor.drive(player, gas)
  }

  event(event: RaceEvent) {
    if (!this.enabled || !this.ctx) return
    switch (event.type) {
      case 'pickup':
        this.tone(784, 0.18, 0.15)
        this.tone(1175, 0.23, 0.13, 0.075)
        break
      case 'boost':
        this.burst(340, 3200, 0.68, 0.27)
        this.tone(210, 0.45, 0.095, 0, 820, 'sine')
        break
      case 'shield':
        for (const [i, hz] of [587, 740, 880, 1175].entries()) this.tone(hz, 0.5, 0.105, i * 0.05)
        break
      case 'slime':
        this.tone(390, 0.21, 0.14, 0, 105, 'sine')
        this.tone(250, 0.25, 0.16, 0.085, 540, 'sine')
        break
      case 'pulse':
        this.tone(710, 0.42, 0.17, 0, 60)
        this.tone(300, 0.4, 0.13, 0.12, 55)
        this.burst(1900, 180, 0.42, 0.15)
        break
      case 'hit':
        if (this.ctx.currentTime - this.lastHit < 0.12) return
        this.lastHit = this.ctx.currentTime
        this.tone(174, 0.26, 0.22, 0, 48, 'sine')
        this.burst(1650, 165, 0.26, 0.34)
        break
      case 'lap':
        this.tone(659, 0.26, 0.18)
        this.tone(988, 0.4, 0.14, 0.13)
        break
      case 'finish':
        for (const [i, hz] of [523, 659, 784, 1047, 784, 1175, 1319].entries()) {
          this.tone(hz, i === 6 ? 0.8 : 0.33, 0.17, i * 0.117)
          this.tone(hz / 2, 0.38, 0.12, i * 0.117)
        }
    }
  }

  stop() {
    if (this.bus && this.ctx) this.bus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.018)
    this.motor?.stop()
    this.motor = undefined
    this.bus = undefined
    this.lastHit = -1
  }
}
