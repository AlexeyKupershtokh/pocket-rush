import type { Vector3 } from 'three'

export type Item = 'boost' | 'shield' | 'pulse' | 'slime'
export type Level = 'normal' | 'hard'
export interface Frame {
  pos: Vector3
  forward: Vector3
  right: Vector3
  curvature: number
}
export interface Track {
  id: number // 0..3
  length: number
  width: number // full road width
  at(s: number, offset?: number): Frame // s = distance in world units, wraps, offset positive right
  bridges: [number, number][] // intervals, units of s
  tunnels: [number, number][] // intervals, units of s
}
export interface Driver {
  id: number // 0 player
  color: number // hex
  name: string
  s: number // cumulative distance
  offset: number
  pos: Vector3
  forward: Vector3 // direction car is facing
  speed: number
  drift: number // -1..1
  item: Item | null
  boost: number // seconds remaining
  shield: number
  stun: number
  place: number // 1..5
  lap: number // 1..3
  finish: number | null // seconds
}
export interface Prop {
  kind: 'cone' | 'oil' | 'box' | 'slime' | 'pad'
  s: number
  offset: number
  pos: Vector3
  active: boolean
}
export interface RaceEvent {
  type: 'boost' | 'shield' | 'pulse' | 'slime' | 'hit' | 'pickup' | 'lap' | 'finish'
  id: number // driver
  pos: Vector3
}
export interface Controls {
  gas: boolean
  brake: boolean
  steer: number // -1..1
  drift: boolean
  use: boolean // single press
  reset: boolean // single press
}
export interface State {
  track: Track
  cars: Driver[]
  props: Prop[]
  time: number // elapsed race seconds, excluding the countdown
  events: RaceEvent[] // events during last step
}
