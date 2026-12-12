import type { Controls, Driver, Item, Level, Prop, RaceEvent, State, Track } from './types'

const grid = [
  { name: 'Рэй', color: 0x148dff, id: 1 },
  { name: 'Спарк', color: 0xffbe13, id: 2 },
  { name: 'Вы', color: 0xfb3425, id: 0 },
  { name: 'Мята', color: 0x16d790, id: 3 },
  { name: 'Вольт', color: 0xab62ff, id: 4 },
]

interface Car extends Driver {
  sideSpeed: number
  driftTime: number
  driftLock: number
  line: number
  thinkAt: number
  useAt: number
  pickupAt: number
  reaction: number
  bumpLock: number
  lastPad?: Prop
  lastOil?: Prop
}

interface Obstacle extends Prop {
  owner?: number
  until: number
}

const LAPS = 3
const MAX_SPEED = 35
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
const approach = (x: number, target: number, amount: number) =>
  x + clamp(target - x, -amount, amount)

function makeProps(track: Track): Obstacle[] {
  const props: Obstacle[] = []
  function add(kind: Prop['kind'], s: number, offset: number, owner?: number) {
    props.push({
      kind, s, offset, owner, pos: track.at(s, offset).pos,
      active: kind !== 'slime', until: 0,
    })
  }
  // Alternate speed lines, pickups and hazards, swapping sides by track.
  const sides = [1, -1, -1, 1, -1, 1]
  const groups = 4 + Number(track.id >= 2)
  for (let i = 0; i < groups; i++) {
    const section = track.length / groups
    const s = i * section
    const side = sides[(i + track.id) % sides.length]
    for (const x of [-4.1, 0, 4.1]) add('box', s + section * 0.17, x)
    for (const x of [-2.4, 2.4]) add('box', s + section * 0.24, x)
    add('cone', s + section * 0.4, side * 4.6)
    add('cone', s + section * 0.4, side * 2.4)
    add('pad', s + section * 0.57, side * -3.8)
    add('oil', s + section * 0.83, ((i + track.id) % 3 - 1) * 3.8)
  }
  for (const { id } of grid) add('slime', 0, 0, id)
  return props
}

export class Race implements State {
  readonly cars: Car[]
  readonly props: Obstacle[]
  readonly events: RaceEvent[] = []
  time = 0

  constructor(
    readonly track: Track,
    readonly level: Level,
    private readonly random: () => number = Math.random,
  ) {
    this.props = makeProps(track)
    this.cars = grid.map((entry, index) => {
      const row = Math.floor(index / 2)
      const s = -3 - row * 7 - (index % 2) * 2
      const offset = index % 2 ? 2.5 : -2.5
      const { pos, forward } = track.at(s, offset)
      return {
        ...entry, pos, forward, s, offset, speed: 0, sideSpeed: 0, drift: 0,
        item: null, boost: 0, shield: 0, stun: 0, lap: 1, place: index + 1,
        finish: null, line: offset, thinkAt: 0, reaction: this.random() * 0.28 + 0.1,
        driftTime: 0, driftLock: 0, useAt: 0, pickupAt: 0, bumpLock: 0,
      }
    }).sort((a, b) => a.id - b.id)
  }

  private emit(type: RaceEvent['type'], car: Car) {
    this.events.push({ type, id: car.id, pos: car.pos.clone() })
  }

  private wrap(s: number) {
    const length = this.track.length
    return ((s % length) + length) % length
  }

  // Signed shortest distance keeps AI and contacts working across the line.
  private gap(s: number) {
    const length = this.track.length
    return s - Math.round(s / length) * length
  }

  private pickup(car: Car) {
    const choices: Item[] = car.place <= 2
      ? ['boost', 'shield', 'pulse', 'slime', 'slime']
      : ['boost', 'shield', 'pulse', 'slime', 'boost']
    car.item = choices[Math.floor(this.random() * choices.length)]
    car.pickupAt = this.time + 0.9
    car.useAt = this.time + 0.45 + this.random() * 1.15
    this.emit('pickup', car)
  }

  private hit(car: Car, factor: number, stun: number) {
    car.speed *= factor
    car.stun = Math.max(car.stun, stun)
    car.boost = 0
    car.driftTime = 0
    this.emit('hit', car)
  }

  private trigger(car: Car) {
    const item = car.item
    if (!item || car.stun > 0) return
    if (item === 'boost') car.boost = Math.max(car.boost, 2)
    if (item === 'shield') car.shield = 5
    if (item === 'pulse') {
      for (const other of this.cars) {
        if (other === car || other.finish !== null || other.shield > 0 || other.stun > 0) continue
        if (car.pos.distanceToSquared(other.pos) < 27 ** 2) this.hit(other, 0.54, 0.45)
      }
    }
    if (item === 'slime') {
      const slime = this.props.find(prop => prop.owner === car.id)!
      slime.active = true
      slime.until = this.time + 10
      slime.s = this.wrap(car.s - 4.5)
      slime.offset = car.offset
      slime.pos.copy(this.track.at(slime.s, slime.offset).pos)
    }
    this.emit(item, car)
    car.item = null
  }

  private contacts(car: Car) {
    if (car.lastPad && Math.abs(this.gap(car.s - car.lastPad.s)) > 6) car.lastPad = undefined
    if (car.lastOil && Math.abs(this.gap(car.s - car.lastOil.s)) > 6) car.lastOil = undefined
    for (const prop of this.props) {
      if (!prop.active) continue
      const ds = Math.abs(this.gap(prop.s - car.s))
      if (ds > 3.5) continue
      const dx = Math.abs(car.offset - prop.offset)
      if (prop.kind === 'box') {
        if (!car.item && this.time >= car.pickupAt && ds < 2.2 && dx < 1.85) {
          this.pickup(car)
          prop.active = false
          prop.until = this.time + 2.5
        }
      } else if (prop.kind === 'pad') {
        if (dx < 2.5 && car.lastPad !== prop && car.speed > 0) {
          car.lastPad = prop
          car.boost = Math.max(car.boost, 0.9)
          this.emit('boost', car)
        }
      } else if (prop.kind === 'cone') {
        if (ds < 1.9 && dx < 1.35) {
          if (car.shield <= 0 && car.stun <= 0) this.hit(car, 0.76, 0.14)
          prop.active = false
          prop.until = this.time + 4
        }
      } else if (prop.owner !== car.id && dx < 2.1 && ds < 2.6 && car.shield <= 0) {
        if (car.stun <= 0 && car.lastOil !== prop) {
          const oil = prop.kind === 'oil'
          this.hit(car, oil ? 0.68 : 0.48, oil ? 0.48 : 0.65)
          if (oil) {
            car.lastOil = prop
            car.sideSpeed = car.offset > prop.offset ? 9 : -9
          } else prop.active = false
        }
      }
    }
  }

  // Bots plan their line at intervals. They see the same pickups and hazards as
  // the player, with more frequent corrections and longer sight on hard.
  private plan(car: Car) {
    const hard = this.level === 'hard'
    car.thinkAt = this.time + (hard ? 0.11 : 0.23) + this.random() * 0.1
    const turn = this.track.at(car.s + 13).curvature
    const bias = (car.id % 2 ? -1 : 1) * (car.id > 2 ? 2.8 : 1.1)
    let line = clamp(turn * (hard ? 160 : 90) + bias, -4.7, 4.7)
    let nearest = hard ? 36 : 24
    for (const prop of this.props) {
      if (!prop.active || prop.owner === car.id) continue
      const ds = this.gap(prop.s - car.s)
      if (ds < 0 || ds > nearest) continue
      if (prop.kind === 'box') {
        if (car.item || this.time < car.pickupAt || Math.abs(prop.offset - car.offset) > 2.3) continue
        line = prop.offset
      } else if (prop.kind === 'pad') {
        if (Math.abs(prop.offset - car.offset) > (hard ? 8 : 4.5)) continue
        line = prop.offset
      } else {
        if (car.shield > 0 || Math.abs(prop.offset - line) > 3) continue
        line = prop.offset + (prop.offset > 0 ? -3.4 : 3.4)
      }
      nearest = ds
    }
    for (const other of this.cars) {
      if (other === car || other.finish !== null) continue
      const ds = this.gap(other.s - car.s)
      if (ds < 0 || ds > 12 || Math.abs(other.offset - line) > 2.3 || other.speed > car.speed + 1) continue
      line = other.offset + (other.offset > 0 ? -3.2 : 3.2)
    }
    car.line = clamp(line + (this.random() - 0.5) * (hard ? 0.5 : 1.6), -5.7, 5.7)
  }

  private wantsItem(car: Car) {
    if (!car.item || this.time < car.useAt) return false
    if (car.item === 'boost') return car.boost <= 0.2
    if (car.item !== 'pulse') return true
    return this.cars.some(other =>
      other !== car && other.finish === null && other.shield <= 0 &&
      car.pos.distanceToSquared(other.pos) < 26 ** 2,
    ) || this.time > car.useAt + 3
  }

  private drive(car: Car, dt: number, input: Controls) {
    const bot = car.id !== 0
    const hard = this.level === 'hard'
    const gas = bot ? this.time >= car.reaction : input.gas
    const braking = !bot && input.brake
    const { curvature } = this.track.at(car.s)
    if (bot && this.time >= car.thinkAt) this.plan(car)

    const steering = bot ? clamp((car.line - car.offset) * 0.37, -1, 1) : clamp(input.steer, -1, 1)
    const drifting = !bot && input.drift && car.speed > 15 && !car.stun && Math.abs(steering) > 0.2
    if (drifting) car.driftTime += dt
    else {
      if (car.driftTime > 0.45 && !car.driftLock) {
        car.boost = Math.max(car.boost, 0.57)
        car.driftLock = 1.2
        this.emit('boost', car)
      }
      car.driftTime = 0
    }
    car.drift = approach(car.drift, drifting ? steering : 0, dt * 5)

    const edge = this.track.width * 0.5 - 1
    const rough = clamp((Math.abs(car.offset) - edge + 1.7) / 1.5, 0, 1)
    const catchup = clamp((this.cars[0].s - car.s) * 0.034, -1.5, hard ? 2 : 2.85)
    let cruise = MAX_SPEED
    if (bot) cruise += (hard ? -0.6 : -2.35) - car.id * 0.34 + catchup
    if (car.boost) cruise += 12
    if (drifting) cruise -= 3
    cruise -= rough * 7 + Math.abs(steering) * 1.8
    if (braking) car.speed = approach(car.speed, -8, dt * (car.speed > 0 ? 32 : 9))
    else if (!gas) car.speed = approach(car.speed, 0, dt * 9)
    else if (!car.stun) {
      const accel = car.boost ? 39 : 19 - Math.max(0, car.speed) * 0.25
      car.speed = approach(car.speed, cruise, dt * (car.speed > cruise ? 16 : accel))
    }

    // Frenet coordinates: inertial outward slip on bends and an actual distance
    // advantage from the shorter inside path. Releasing steer holds the lane.
    const slide = curvature * car.speed ** 2 * (drifting ? 0.04 : 0.105)
    const side = steering * clamp(car.speed * 0.49, -5, 15) - slide
    const recenter = steering === 0
      ? Math.sign(car.offset) * Math.max(Math.abs(car.offset) - 4.3, 0) * clamp(Math.abs(car.speed) * 0.25, 0, 2)
      : 0
    const grip = car.stun ? 1.8 : drifting ? 5.5 : 10.5
    car.sideSpeed += (side - recenter - car.sideSpeed) * (1 - Math.exp(-grip * dt))
    car.offset += car.sideSpeed * dt
    if (Math.abs(car.offset) > edge) {
      if (Math.abs(car.sideSpeed) > 3 && !car.bumpLock) {
        car.speed *= 0.84
        car.bumpLock = 0.55
        this.emit('hit', car)
      }
      car.offset = Math.sign(car.offset) * edge
      car.sideSpeed *= -0.65
    }
    const progress = car.speed / (1 - car.offset * curvature)
    car.s += progress * dt
  }

  private collide(a: Car, b: Car) {
    const ds = this.gap(b.s - a.s)
    const dx = b.offset - a.offset
    const overlap = 1.96 - Math.abs(dx)
    const rear = 3.5 - Math.abs(ds)
    if (overlap <= 0 || rear <= 0) return
    if (rear < overlap) {
      const [front, back] = ds > 0 ? [b, a] : [a, b]
      const impulse = Math.max(back.speed - front.speed, 0) * 0.6
      front.speed += impulse
      back.speed -= impulse
      back.s -= rear
      if (impulse > 4 && !back.bumpLock) {
        back.bumpLock = 0.4
        this.emit('hit', back)
      }
    } else {
      const sign = dx < 0 ? -1 : 1
      const impulse = Math.max((a.sideSpeed - b.sideSpeed) * sign, 0) * 0.8
      const edge = this.track.width * 0.5 - 1
      a.offset = clamp(a.offset - sign * overlap / 2, -edge, edge)
      b.offset = clamp(b.offset + sign * overlap / 2, -edge, edge)
      a.sideSpeed -= sign * impulse
      b.sideSpeed += sign * impulse
    }
  }

  step(dt: number, input: Controls) {
    this.events.length = 0
    this.time += dt
    const length = this.track.length
    for (const prop of this.props) {
      if (prop.until <= this.time) prop.active = prop.kind !== 'slime'
    }
    for (const car of this.cars) {
      if (car.finish !== null) continue
      car.boost = Math.max(car.boost - dt, 0)
      car.shield = Math.max(car.shield - dt, 0)
      car.stun = Math.max(car.stun - dt, 0)
      car.driftLock = Math.max(car.driftLock - dt, 0)
      car.bumpLock = Math.max(car.bumpLock - dt, 0)
      if (!car.id && input.reset) {
        car.offset = car.sideSpeed = car.stun = car.driftTime = car.drift = 0
        car.speed = clamp(car.speed, 0, 7)
      }
      if (car.id ? this.wantsItem(car) : input.use) this.trigger(car)
      this.drive(car, dt, input)
    }
    for (const a of this.cars) {
      if (a.finish !== null) continue
      for (const b of this.cars) {
        if (a.id < b.id && b.finish === null) this.collide(a, b)
      }
    }
    for (const car of this.cars) {
      if (car.finish !== null) {
        car.speed = approach(car.speed, 0, dt * 11)
        car.s += car.speed * dt
        car.sideSpeed = car.drift = car.boost = car.shield = car.stun = 0
      }
      const frame = this.track.at(car.s, car.offset)
      car.pos.copy(frame.pos)
      const yaw = car.sideSpeed / Math.max(Math.abs(car.speed), 15) + car.drift * 0.46
      car.forward.copy(frame.forward).addScaledVector(frame.right, yaw).normalize()
      if (car.finish !== null) continue
      this.contacts(car)
      if (car.s >= length * LAPS) {
        car.finish = this.time - clamp((car.s - length * LAPS) / Math.max(car.speed, 1), 0, dt)
        this.emit('finish', car)
      } else if (car.s >= length * car.lap) {
        car.lap++
        this.emit('lap', car)
      }
    }
    const order = [...this.cars].sort((a, b) =>
      (a.finish ?? Infinity) - (b.finish ?? Infinity) || b.s - a.s,
    )
    order.forEach((car, i) => { car.place = i + 1 })
  }
}
