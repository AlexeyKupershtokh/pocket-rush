import {
  Color, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial,
  Object3D, PlaneGeometry, Vector3, type BufferGeometry, type Material, type Scene,
} from 'three'
import type { Driver, RaceEvent } from './types'

const up = new Vector3(0, 1, 0)
const origin = new Vector3()
const rotation = new Matrix4()

/** A small moving pool of instances. Camera-distance culling happens before adding an instance. */
export class Batch {
  private mesh: InstancedMesh

  constructor(scene: Scene, geometry: BufferGeometry, material: Material, capacity: number, casts = false) {
    this.mesh = new InstancedMesh(geometry, material, capacity)
    this.mesh.count = 0
    this.mesh.castShadow = casts
    this.mesh.frustumCulled = false
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    scene.add(this.mesh)
  }

  clear() {
    this.mesh.count = 0
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }

  add(obj: Object3D, tint?: Color) {
    obj.updateMatrix()
    if (tint) this.mesh.setColorAt(this.mesh.count, tint)
    this.mesh.setMatrixAt(this.mesh.count++, obj.matrix)
  }

  dispose() {
    this.mesh.dispose()
  }
}

export function align(obj: Object3D, pos: Vector3, forward: Vector3) {
  obj.position.copy(pos)
  obj.quaternion.setFromRotationMatrix(rotation.lookAt(origin, forward, up))
  obj.scale.setScalar(1)
}

const sparkColors = [0xff8815, 0xffd028, 0xfff099, 0xffffff]
const iceColors = [0x1568ff, 0x33e8ff, 0xaaffff, 0xffffff]
const candyColors = [0xff2983, 0xffe525, 0x27beff, 0x88fa50, 0xfb6a13]
const smokeColors = [0x9ca6c8, 0xe9ebfc, 0xf3eeea]

class Particle {
  pos = new Vector3()
  velocity = new Vector3()
  color = new Color()
  size = 0
  life = 0
  duration = 0
  gravity = 0
}

export class Motion {
  private readonly particles = Array.from({ length: 240 }, () => new Particle())
  private readonly skids = Array.from({ length: 256 }, () => ({
    from: new Vector3(), to: new Vector3(), life: 0,
  }))
  private readonly prev
  private nextParticle = 0
  private nextSkid = 0
  private readonly bits: Batch
  private readonly tracks: Batch
  private readonly obj = new Object3D()
  private readonly point = new Vector3()
  private readonly direction = new Vector3()

  constructor(scene: Scene, carCount: number) {
    this.prev = Array.from({ length: carCount }, () => ({
      left: new Vector3(), right: new Vector3(), sliding: false, carry: 0,
    }))
    this.bits = new Batch(scene, new IcosahedronGeometry(1, 0),
      new MeshBasicMaterial({ transparent: true, opacity: .8, depthWrite: false }), this.particles.length)
    this.tracks = new Batch(scene, new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: 0x090d1c, transparent: true, opacity: .49, depthWrite: false }),
      this.skids.length)
  }

  private spawn(pos: Vector3, palette: number[], radius: number, speed: number, duration: number, gravity: number) {
    const p = this.particles[this.nextParticle++ % this.particles.length]
    p.pos.copy(pos)
    p.velocity.set(Math.random() - .5, Math.random(), Math.random() - .5).multiplyScalar(speed)
    p.color.set(palette[Math.floor(Math.random() * palette.length)])
    p.size = radius * (.55 + .72 * Math.random())
    p.life = p.duration = duration * (.66 + .54 * Math.random())
    p.gravity = gravity
    return p
  }

  burst({ type, pos, id }: RaceEvent) {
    const win = type === 'finish' && !id
    const sparks = type === 'hit' || type === 'boost'
    const palette = win ? candyColors : sparks ? sparkColors : type === 'slime' ? [0xa1ff29] : iceColors
    const count = win ? 96 : type === 'lap' || type === 'finish' ? 0 : sparks ? 19 : 14
    for (let i = 0; i < count; i++) {
      const p = this.spawn(pos, palette, win ? .21 : .155, win ? 22 : 12, win ? 1.65 : .47, 22)
      p.pos.y += .71
    }
  }

  // Record two strips from the rear axle, subdividing by distance rather than by frames.
  tires(driver: Driver, car: Object3D, dt: number) {
    const prev = this.prev[driver.id]
    const sliding = Math.abs(driver.drift) > .14 || driver.stun > 0
    prev.carry += dt * (sliding ? 34 : driver.boost > 0 ? 46 : 0)
    const count = Math.floor(prev.carry)
    prev.carry -= count
    for (const sign of [-1, 1]) {
      const last = sign < 0 ? prev.left : prev.right
      const point = this.point.set(sign * .778, .074, 1.08).applyQuaternion(car.quaternion).add(car.position)
      if (sliding) {
        const d = last.distanceToSquared(point)
        if (!prev.sliding || d > 16) last.copy(point)
        else if (d > .16) {
          const skid = this.skids[this.nextSkid++ % this.skids.length]
          skid.from.copy(last)
          skid.to.copy(point)
          skid.life = 3.6
          last.copy(point)
        }
      }
      if (!sliding) point.set(sign * .51, .33, 1.79).applyQuaternion(car.quaternion).add(car.position)
      for (let i = 0; i < count; i++) {
        const p = sliding ? this.spawn(point, smokeColors, .29, 3.8, .38, -1.3)
          : this.spawn(point, iceColors, .167, 3.5, .28, 1.7)
        p.pos.addScaledVector(driver.forward, -driver.speed * dt * i / count)
      }
    }
    prev.sliding = sliding
  }

  update(dt: number) {
    const { obj } = this
    this.bits.clear()
    this.tracks.clear()
    for (const p of this.particles) {
      if (p.life <= 0) continue
      p.life -= dt
      if (p.life <= 0) continue
      p.velocity.y -= p.gravity * dt
      p.pos.addScaledVector(p.velocity, dt)
      obj.position.copy(p.pos)
      obj.rotation.set(p.life * 11, p.life * 7, p.life * 4)
      obj.scale.setScalar(Math.sqrt(p.life / p.duration) * p.size)
      this.bits.add(obj, p.color)
    }
    for (const s of this.skids) {
      if (s.life <= 0) continue
      s.life -= dt
      if (s.life <= 0) continue
      const dir = this.direction.subVectors(s.to, s.from)
      align(obj, s.from, dir)
      obj.position.addScaledVector(dir, .5)
      obj.scale.set(.248 * Math.min(s.life, 1), 1, dir.length() + .022)
      this.tracks.add(obj)
    }
  }

  dispose() {
    this.bits.dispose()
    this.tracks.dispose()
  }
}
