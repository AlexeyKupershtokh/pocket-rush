import {
  Mesh, PCFSoftShadowMap, PerspectiveCamera, Scene, Texture, Vector3, WebGLRenderer,
} from 'three'
import { Race } from './race'
import { createTrack } from './tracks'
import { World } from './world'
import { Cars } from './cars'
import { Hud } from './hud'
import type { AudioFX } from './audio'
import type { Input } from './input'
import type { Level, RaceEvent } from './types'
import { get } from './ui'

const tick = 1 / 120
const quiet = matchMedia('(prefers-reduced-motion: reduce)')

export class Game {
  readonly race: Race
  private scene = new Scene()
  private camera = new PerspectiveCamera(49, 1, .6, 148)
  private renderer: WebGLRenderer
  private cars: Cars
  private world: World
  private hud: Hud
  private requested = 0
  private elapsed = 0
  private last = 0
  private held = false
  private countdown = 3
  private beep = 4
  private speed = 0
  private lane = 0
  private shake = 0
  private events: RaceEvent[] = []
  private scale = 1
  private samples = 0
  private duration = 0
  private active = false
  private heading = new Vector3(0, 0, -1)

  constructor(
    id: number, level: Level, private input: Input, private sound: AudioFX,
    private finished: (race: Race) => void, private failed: (err: unknown) => void,
  ) {
    const track = createTrack(id)
    this.race = new Race(track, level)
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
    if (!context) throw Error('WebGL2')
    const renderer = this.renderer = new WebGLRenderer({ canvas, context, antialias: true })
    renderer.shadowMap.enabled = id !== 2
    renderer.shadowMap.type = PCFSoftShadowMap
    get('viewport').replaceChildren(canvas)
    this.resize()
    this.world = new World(this.scene, track)
    this.cars = new Cars(this.scene, this.race)
    this.hud = new Hud(track)
    canvas.addEventListener('webglcontextlost', this.contextLost)
    window.addEventListener('resize', this.resize)
  }

  private contextLost = (e: Event) => {
    e.preventDefault()
    this.failed(new Error('ContextLost'))
  }

  private resize = () => {
    const { clientWidth: w, clientHeight: h } = get('game')
    if (!w || !h) return
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    // Limit fill rate on high-DPI phones and large Retina displays.
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2480000 / (w * h)))
    this.renderer.setSize(Math.round(w * ratio * this.scale), Math.round(h * ratio * this.scale), false)
  }

  private follow(dt: number) {
    const { track, cars } = this.race
    const car = cars[0]
    const cam = this.camera
    const narrow = Math.min(1, Math.max(0, 1.25 - cam.aspect))
    const speed = Math.min(Math.abs(car.speed) / 35, 1.25)
    this.speed += (speed - this.speed) * (1 - Math.exp(-dt * 4))
    this.lane += (car.offset - this.lane) * (1 - Math.exp(-dt * 7))
    const frame = track.at(car.s, this.lane * (.32 + .52 * narrow))
    const tangent = track.at(car.s + 6 * this.speed).forward
    tangent.y = 0
    this.heading.lerp(tangent, 1 - Math.exp(-dt * 14)).normalize()
    const away = 15 + this.speed * 1.8
    const up = 22 + narrow * 8 + this.speed * 1.3
    cam.position.copy(frame.pos).addScaledVector(this.heading, -away)
    cam.position.y += up
    const look = frame.pos.addScaledVector(this.heading, 3.2 + this.speed * 5.2)
    if (!quiet.matches && this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt)
      look.x += Math.sin(this.shake * 103) * this.shake
      look.z += Math.cos(this.shake * 91) * this.shake
    }
    cam.lookAt(look)
    cam.fov = 49 + narrow * 12 + (quiet.matches ? 0 : this.speed * 2)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }

  private render(dt: number) {
    this.follow(dt)
    this.world.update(this.race, this.camera, dt)
    this.cars.update(this.race, dt, this.events)
    this.renderer.render(this.scene, this.camera)
    this.hud.update(this.race, this.camera, this.countdown, this.events)
  }

  private animate = (now: number) => {
    if (!this.active) return
    try {
      const dt = this.last ? Math.min((now - this.last) / 1000, .1) : 0
      this.last = now
      if (this.samples++ < 60) this.duration += dt
      else {
        if (this.duration > 1.65 && this.scale > .66) {
          this.scale *= .82
          this.resize()
        }
        this.duration = this.samples = 0
      }
      this.events.length = 0
      const car = this.race.cars[0]
      if (this.countdown > 0) {
        this.countdown = Math.max(0, this.countdown - dt * 1.24)
        if (Math.ceil(this.countdown) !== this.beep) {
          this.beep = Math.ceil(this.countdown)
          this.sound.countdown(this.beep)
        }
      } else {
        this.elapsed += dt
        while (this.elapsed >= tick) {
          const controls = this.input.sample()
          this.held = controls.gas
          this.race.step(tick, controls)
          this.events.push(...this.race.events)
          this.elapsed -= tick
        }
      }
      for (const event of this.events) {
        if (event.id) continue
        if (event.type === 'hit') this.shake = .24
        if (event.type === 'finish') this.sound.stop()
        this.sound.event(event)
      }
      if (!car.finish) this.sound.drive(car, this.held)
      this.render(dt)
      if (car.finish && this.race.time - car.finish > 1.15) {
        this.active = false
        // Finish the bots off-screen to report their actual order and times.
        // The player's result has already been locked at the finish line.
        const idle = { gas:false, brake:false, drift:false, steer:0, reset:false, use:false }
        const limit = this.race.time + 60
        while (this.race.cars.some(c => c.finish === null) && this.race.time < limit) {
          this.race.step(tick, idle)
        }
        this.finished(this.race)
        return
      }
      this.requested = requestAnimationFrame(this.animate)
    } catch (e) {
      this.failed(e)
    }
  }

  start() {
    this.render(0)
    this.resume()
  }

  resume() {
    if (this.active) return
    this.active = true
    this.last = 0
    this.requested = requestAnimationFrame(this.animate)
  }

  pause() {
    this.active = false
    this.held = false
    cancelAnimationFrame(this.requested)
    this.sound.stop()
    this.input.clear()
  }

  dispose() {
    this.pause()
    window.removeEventListener('resize', this.resize)
    const canvas = this.renderer.domElement
    canvas.removeEventListener('webglcontextlost', this.contextLost)
    this.cars.dispose()
    this.world.dispose()
    const resources = new Set<{ dispose(): void }>()
    this.scene.traverse(obj => {
      if (!(obj instanceof Mesh)) return
      resources.add(obj.geometry)
      for (const material of [obj.material].flat()) {
        resources.add(material)
        for (const value of Object.values(material)) if (value instanceof Texture) resources.add(value)
      }
    })
    for (const resource of resources) resource.dispose()
    this.scene.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    canvas.remove()
  }
}
