import {
  AdditiveBlending, ConeGeometry, Group, Mesh, MeshBasicMaterial,
  MeshPhongMaterial, Object3D, PlaneGeometry, PointLight, RingGeometry, Scene,
  ShaderMaterial, SphereGeometry, SpotLight, type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Driver, Prop, RaceEvent, State } from './types'
import { toyCar, trafficCone } from './models'
import { boostPad, headlamp, mysteryBox, puddle, radial } from './decals'
import { align, Batch, Motion } from './motion'

const floor = (w: number, l: number) => new PlaneGeometry(w, l).rotateX(-Math.PI / 2)
const flat = (map: Texture) => new MeshBasicMaterial({ map, alphaTest: .38 })

function shieldBubble() {
  const shell = new Mesh(new SphereGeometry(1, 24, 16), new ShaderMaterial({
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      varying float rim;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        rim = 1. - max(0., dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float rim;
      void main() {
        gl_FragColor = vec4(.06, .83, 1., .07 + pow(rim, 2.) * 1.7);
        #include <colorspace_fragment>
      }
    `,
  }))
  shell.position.y = .56
  return shell
}

function turboJets() {
  const jets = new Group()
  const plume = new ConeGeometry(.21, 1.75, 7).rotateX(Math.PI / 2)
  const blue = new MeshBasicMaterial({ color: 0x13dfff, transparent: true, opacity: .8 })
  const core = new MeshBasicMaterial({ color: 0xfffee1 })
  for (const sign of [-1, 1]) {
    const flame = new Mesh(plume, blue)
    const inner = new Mesh(plume, core)
    inner.position.set(sign * .51, .31, .46)
    inner.scale.set(.84, .84, .52)
    flame.position.set(sign * .51, .31, .875)
    jets.add(flame, inner)
  }
  jets.position.z = 1.6
  return jets
}

class Toy {
  readonly root = new Group()
  readonly body: Mesh<ReturnType<typeof toyCar>, MeshPhongMaterial>
  readonly shield = shieldBubble()
  readonly jets = turboJets()
  readonly wave = new Mesh(new RingGeometry(.946, 1, 72).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: 0xeb70ff, transparent: true, depthWrite: false, blending: AdditiveBlending }))
  impact = 0
  waveTime = 0

  constructor(scene: Scene, car: Driver, night: boolean) {
    this.body = new Mesh(toyCar(car, night), new MeshPhongMaterial({
      vertexColors: true, specular: 0x3e4148, shininess: 27,
    }))
    this.body.castShadow = true
    this.body.receiveShadow = true
    this.root.add(this.body, this.shield, this.jets)
    scene.add(this.root, this.wave)
    if (night && !car.id) {
      // Parent both the target and the light to the car so elevation and
      // steering change how the beam sweeps over the road and other racers.
      const light = new SpotLight(0xfffde3, 49, 22, .58, .66, 1.5)
      light.position.set(0, 1.1, -1.61)
      light.target.position.set(0, 0, -7.5)
      const glow = new PointLight(0xff2815, 6, 4)
      glow.position.set(0, .68, 1.87)
      this.root.add(light, light.target, glow)
    }
  }

  event(event: RaceEvent, driver: Driver) {
    if (event.type === 'hit') this.impact = .25
    if (event.type === 'pulse') {
      this.waveTime = .57
      align(this.wave, event.pos, driver.forward)
      this.wave.position.y += .41
    }
  }

  update(driver: Driver, time: number, elapsed: number, dt: number) {
    const { root, body, wave } = this
    const scale = driver.finish !== null && driver.id !== 0
      ? Math.min(1, Math.max(0, (driver.finish + 1.6 - elapsed) / .4))
      : 1
    align(root, driver.pos, driver.forward)
    root.scale.setScalar(scale)
    root.visible = scale > 0
    this.impact = Math.max(0, this.impact - dt)
    body.material.emissive.setRGB(this.impact * 1.3, this.impact * .4, 0)
    body.rotation.y = driver.stun > 0 ? Math.sin(driver.stun * 24) * .44 : 0
    body.rotation.z = driver.drift * .105 + Math.sin(this.impact * 34) * this.impact
    body.position.y = .018 + .011 * Math.sin(time * 25 + driver.id * 2.3) + this.impact * .8
    this.jets.visible = driver.boost > 0
    this.jets.scale.z = 1 + .21 * Math.sin(time * 41)
    this.shield.visible = driver.shield > 0 && (driver.shield > .88 || Math.sin(time * 25) > -.32)
    this.shield.scale.set(1.76, 1.43, 2.4).multiplyScalar(1 + .025 * Math.sin(time * 9))
    this.waveTime = Math.max(0, this.waveTime - dt)
    wave.visible = this.waveTime > 0
    wave.scale.setScalar((1 - this.waveTime / .57) * 27)
    wave.material.opacity = Math.min(1, this.waveTime * 5.2)
  }
}

/** Scene-wide batches for collectible boxes, cones, skid marks and ground effects. */
export class Cars {
  private readonly toys: Toy[]
  private readonly objects: Record<Prop['kind'], Batch>
  private readonly motion: Motion
  private readonly shadows: Batch
  private readonly beams?: Batch
  private readonly tailLights?: Batch
  private readonly obj = new Object3D()
  private readonly cones = new Map<Prop, number>()
  private time = 0

  constructor(scene: Scene, state: State) {
    const night = state.track.id === 2
    this.toys = state.cars.map(car => new Toy(scene, car, night))
    this.motion = new Motion(scene, state.cars.length)
    const count = state.props.length
    this.objects = {
      box: new Batch(scene, new RoundedBoxGeometry(1.49, 1.49, 1.49, 1, .14),
        new MeshPhongMaterial({ map: mysteryBox(), emissive: 0x09429e, shininess: 24 }), count),
      cone: new Batch(scene, trafficCone(night), new MeshPhongMaterial({ vertexColors: true }), count, true),
      oil: new Batch(scene, floor(3.6, 4.1), flat(puddle(false)), count),
      slime: new Batch(scene, floor(3.6, 4.1), flat(puddle(true)), count),
      pad: new Batch(scene, floor(3.8, 5), flat(boostPad()), count),
    }
    this.shadows = new Batch(scene, floor(1, 1), new MeshBasicMaterial({
      map: radial(.46), transparent: true, depthWrite: false, color: 0x010523, opacity: .76,
    }), count + state.cars.length)
    if (night) {
      this.beams = new Batch(scene, floor(8, 10), new MeshBasicMaterial({
        map: headlamp(), transparent: true, depthWrite: false, blending: AdditiveBlending,
      }), state.cars.length)
      this.tailLights = new Batch(scene, floor(3.5, 2.5), new MeshBasicMaterial({
        color: 0xff1e0f, map: radial(), transparent: true, opacity: .64, depthWrite: false,
        blending: AdditiveBlending,
      }), state.cars.length)
    }
    this.update(state, 0, [])
  }

  private props(state: State) {
    const { track, props, cars } = state
    const { obj, objects, time } = this
    for (const batch of Object.values(objects)) batch.clear()
    for (const prop of props) {
      const { kind, active, pos } = prop
      if (kind === 'cone') {
        if (active) this.cones.delete(prop)
        else if (!this.cones.has(prop)) this.cones.set(prop, time)
      }
      if (pos.distanceToSquared(cars[0].pos) > 85 ** 2) continue
      if (!active && kind !== 'cone') continue
      const { forward } = track.at(prop.s)
      align(obj, pos, forward)
      if (kind === 'cone' || kind === 'box') {
        if (!active) {
          // Toss a clipped cone up and away from the driving line.
          const age = time - this.cones.get(prop)!
          if (age >= .86) continue
          obj.translateX(Math.sign(prop.offset) * age * 6)
          obj.translateZ(-age * 9)
          obj.translateY(age * (12 - age * 13.95))
          obj.rotateX(age * 11)
          obj.rotateZ(age * 7)
          obj.scale.setScalar(1 - age ** 2)
          objects.cone.add(obj)
          continue
        }
        obj.position.y += .075
        obj.scale.setScalar(kind === 'box' ? 2.87 : 1.91)
        this.shadows.add(obj)
        obj.scale.setScalar(1)
        if (kind === 'box') {
          obj.position.y += 1.16 + .17 * Math.sin(time * 3.65 + prop.offset * .41)
          obj.rotateY(.39 * Math.sin(time * 2.2))
          obj.rotateX(.12)
        }
      } else {
        obj.position.y += kind === 'slime' ? .067 : .055
      }
      objects[kind].add(obj)
    }
  }

  update(state: State, dt: number, events: RaceEvent[]) {
    this.time += dt
    this.shadows.clear()
    this.beams?.clear()
    this.tailLights?.clear()
    const { cars } = state
    for (const event of events) {
      const driver = cars[event.id]
      this.toys[event.id].event(event, driver)
      if (event.pos.distanceToSquared(cars[0].pos) < 70 ** 2) this.motion.burst(event)
    }
    for (const driver of cars) {
      const toy = this.toys[driver.id]
      toy.update(driver, this.time, state.time, dt)
      if (!toy.root.visible || driver.pos.distanceToSquared(cars[0].pos) > 85 ** 2) continue
      this.motion.tires(driver, toy.root, dt)
      const { obj } = this
      align(obj, driver.pos, driver.forward)
      obj.position.y += .095
      obj.scale.set(3.32, 1, 5.17).multiplyScalar(toy.root.scale.x)
      this.shadows.add(obj)
      if (this.beams && this.tailLights) {
        obj.scale.copy(toy.root.scale)
        obj.translateZ(1.85)
        this.tailLights.add(obj)
        obj.translateZ(-8.04)
        this.beams.add(obj)
      }
    }
    this.motion.update(dt)
    this.props(state)
  }

  // The scene owner disposes shared geometries, textures and materials.
  dispose() {
    this.motion.dispose()
    this.shadows.dispose()
    this.beams?.dispose()
    this.tailLights?.dispose()
    for (const batch of Object.values(this.objects)) batch.dispose()
  }
}
