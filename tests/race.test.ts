import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Race } from '../src/race'
import { createTrack } from '../src/tracks'
import type { Controls, Level } from '../src/types'

const dt = 1 / 120
const gas: Controls = { gas: true, brake: false, drift: false, steer: 0, reset: false, use: false }

function session(id = 0, level: Level = 'normal') {
  let seed = 287
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  return new Race(createTrack(id), level, random)
}

test('tracks loop with smooth headings, valid width and wrapped offsets', () => {
  for (let id = 0; id < 4; id++) {
    const track = createTrack(id)
    assert.ok(track.length > 900)
    assert.ok(track.at(0).forward.z < -0.999)
    assert.ok(track.at(-7).pos.distanceTo(track.at(track.length - 7).pos) < 1e-6)
    for (let s = 0; s < track.length; s += 1) {
      const { pos, forward, right, curvature } = track.at(s)
      assert.ok(Math.abs(forward.dot(right)) < 1e-8)
      assert.ok(Math.abs(pos.distanceTo(track.at(s, 6).pos) - 6) < 1e-6)
      assert.ok(forward.dot(track.at(s + 1).forward) > 0.99)
      assert.ok(Math.abs(curvature * track.width / 2) < 0.5)
      assert.ok(Math.abs(pos.distanceTo(track.at(s + 1).pos) - 1) < 0.01)
    }
    if (id === 3) {
      assert.equal(track.bridges.length, 2)
      assert.equal(track.tunnels.length, 2)
      for (const [a, b] of track.bridges) assert.ok(track.at((a + b) / 2).pos.y > 4)
    }
  }
  assert.throws(() => createTrack(4), RangeError)
})

test('all circuits finish reliably, hard opponents are faster on aggregate', () => {
  const sums = { normal: 0, hard: 0 }
  for (const level of ['normal', 'hard'] as const) {
    for (let id = 0; id < 4; id++) {
      const race = session(id, level)
      assert.equal(race.cars[0].place, 3)
      const laps = [0, 0, 0, 0, 0]
      const finishes = [0, 0, 0, 0, 0]
      for (let frame = 0; frame < 145 / dt; frame++) {
        race.step(dt, gas)
        for (const event of race.events) {
          if (event.type === 'lap') laps[event.id]++
          if (event.type === 'finish') finishes[event.id]++
        }
        if (race.cars.every(car => car.finish !== null)) break
      }
      assert.deepEqual(laps, [2, 2, 2, 2, 2])
      assert.deepEqual(finishes, [1, 1, 1, 1, 1])
      const results = [...race.cars].sort((a, b) => a.finish! - b.finish!)
      results.forEach((car, index) => {
        assert.equal(car.place, index + 1)
        assert.equal(car.lap, 3)
        assert.ok(car.finish && car.finish > 65)
        if (car.id) sums[level] += car.finish
      })
    }
  }
  assert.ok(sums.hard < sums.normal)
})

test('steering, releasing a drift, reverse and recovery', () => {
  const race = session()
  const player = race.cars[0]
  player.s = 5
  player.speed = 25
  for (let i = 0; i < 60; i++) race.step(dt, { ...gas, steer: 1, drift: true })
  assert.ok(player.offset > 0 && player.drift > 0)
  race.step(dt, gas)
  assert.ok(player.boost > 0)
  race.step(dt, { ...gas, reset: true })
  assert.ok(Math.abs(player.offset) < 0.001)
  for (let i = 0; i < 100; i++) race.step(dt, { ...gas, gas: false, brake: true })
  assert.ok(player.speed < 0)
})

test('a pickup is consumed once and pulse respects shields and range', () => {
  const race = session()
  const [player, near, shielded, far] = race.cars
  const box = race.props.find(prop => prop.kind === 'box')!
  player.s = box.s
  player.offset = box.offset
  race.step(dt, gas)
  assert.ok(player.item)
  assert.equal(box.active, false)
  assert.ok(race.events.some(event => event.id === 0 && event.type === 'pickup'))
  player.item = 'boost'
  race.step(dt, { ...gas, use: true })
  assert.equal(player.item, null)
  assert.ok(player.boost > 1)
  near.s = player.s - 8
  shielded.s = player.s - 15
  shielded.shield = 4
  race.step(dt, gas)
  player.item = 'pulse'
  race.step(dt, { ...gas, use: true })
  assert.ok(near.stun > 0)
  assert.equal(shielded.stun, 0)
  assert.equal(far.stun, 0)
  assert.equal(player.stun, 0)
  assert.equal(player.item, null)
})

test('slime wraps across start, ignores its owner and is used up on contact', () => {
  const race = session()
  const [player, rival] = race.cars
  player.s = 2
  player.item = 'slime'
  rival.s = -2.5
  rival.offset = player.offset
  race.step(dt, { ...gas, use: true })
  const slime = race.props.find(prop => prop.kind === 'slime' && prop.owner === player.id)!
  assert.ok(Math.abs(slime.s - (race.track.length - 2.5)) < 1e-6)
  assert.equal(slime.active, false)
  assert.ok(rival.stun > 0)
  assert.equal(player.stun, 0)
})

test('oil, cones and pads affect speed once per pass, shield blocks hazards', () => {
  for (const kind of ['oil', 'cone', 'pad'] as const) {
    for (const shield of [true, false]) {
      const race = session()
      const player = race.cars[0]
      const prop = race.props.find(p => p.kind === kind)!
      player.s = prop.s
      player.offset = prop.offset
      player.speed = 25
      if (shield) player.item = 'shield'
      race.step(dt, { ...gas, use: shield })
      if (kind === 'pad') {
        assert.ok(player.boost > 0)
      } else {
        assert.equal(player.speed < 25, !shield)
        assert.equal(player.stun > 0, !shield)
      }
      race.step(dt, gas)
      assert.ok(!race.events.some(event => event.id === 0))
    }
  }
})

test('crossing the start in reverse does not grant another lap', () => {
  const race = session()
  const player = race.cars[0]
  player.s = race.track.length - 0.05
  player.speed = 30
  race.step(dt, gas)
  assert.equal(player.lap, 2)
  player.speed = -8
  for (let i = 0; i < 30; i++) race.step(dt, { ...gas, brake: true })
  assert.ok(player.s < race.track.length)
  for (let i = 0; i < 150; i++) race.step(dt, gas)
  assert.ok(player.s > race.track.length)
  assert.equal(player.lap, 2)
  assert.equal(player.finish, null)
})
