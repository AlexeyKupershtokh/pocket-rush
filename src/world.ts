import {
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  MeshLambertMaterial,
  Vector3,
  type PerspectiveCamera,
  type Scene,
} from 'three'
import type { State, Track } from './types'
import { bridges, course, tunnel } from './world/course'
import { lightPaint, solidPaint } from './world/geometry'
import { asphalt, floor, glowPaint, windowsPaint } from './world/paint'
import { scenery } from './world/scenery'

const lightDirection = new Vector3(-28, 47, -21)

export class World {
  private readonly sun: DirectionalLight
  private readonly roofs: { from: number; to: number; material: MeshLambertMaterial }[] = []

  constructor(scene: Scene, track: Track) {
    const group = new Group()
    const { id } = track
    const night = id === 2
    const sky = new Color([0xffdb9c, 0xacebff, 0x1e1247, 0xbce8ff][id])
    scene.background = sky
    scene.fog = new Fog(sky, night ? 40 : 48, night ? 93 : 122)
    const ambient = night
      ? new HemisphereLight(0xd0d5ff, 0xab65ff, 1.56)
      : new HemisphereLight(0xfffaff, 0xdec7bb, 1.99)
    const sun = (this.sun = new DirectionalLight(night ? 0xa9d2ff : 0xfff4e3, night ? 1.06 : 2.17))
    sun.position.copy(lightDirection)
    sun.castShadow = !night
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -37, right: 37, bottom: -37, top: 37, near: 1, far: 113 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.044
    sun.shadow.bias = -0.0002
    group.add(ambient, sun, sun.target)
    scene.add(group)

    const paints = {
      solid: solidPaint(),
      glow: lightPaint(),
      road: asphalt(id),
      halo: id >= 2 ? glowPaint() : undefined,
      windows: night ? windowsPaint() : undefined,
    }
    floor(group, track)
    course(group, track, paints)
    scenery(group, track, paints)
    bridges(group, track, paints)
    for (const [from, to] of track.tunnels) {
      const material = solidPaint()
      material.transparent = true
      this.roofs.push({ from, to, material })
      tunnel(group, track, paints, from, to, material)
    }
  }

  update(state: State, _camera: PerspectiveCamera, _dt: number) {
    const { sun } = this
    const car = state.cars[0]
    sun.target.position.copy(car.pos).addScaledVector(car.forward, 9)
    sun.position.copy(sun.target.position).add(lightDirection)

    const s = ((car.s % state.track.length) + state.track.length) % state.track.length
    // Cut away overhead rock for the chase camera. Keep the shadow pass
    // active so cars actually cross from daylight into the tunnel's shade.
    for (const { from, to, material } of this.roofs) {
      material.opacity = Math.min(1, Math.max(0, from - s - 4, s - to - 25) / 7)
      material.depthWrite = material.opacity > 0
      material.colorWrite = material.opacity > 0
    }
  }

  dispose() {
    this.sun.shadow.dispose()
  }
}
