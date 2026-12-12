import {
  BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute,
} from 'three'
import type { Driver } from './types'

type Point = [number, number, number]
type Paint = number | Color

const carbon = 0x101723
const rubber = 0x202431
const white = 0xfffdf1
const chrome = 0xc3d0dd

/**
 * Die-cast toy bodies and props are built from coloured panels. Combine all
 * the panels up front so the detail on a toy costs only one draw call.
 */
class Panels {
  private positions: number[] = []
  private colors: number[] = []
  private paint = new Color()

  face(c: Paint, a: Point, b: Point, d: Point, e?: Point) {
    const { r, g, b: blue } = this.paint.set(c)
    this.positions.push(...a, ...b, ...d)
    this.colors.push(r, g, blue, r, g, blue, r, g, blue)
    if (e) {
      this.positions.push(...a, ...d, ...e)
      this.colors.push(r, g, blue, r, g, blue, r, g, blue)
    }
  }

  join(c: Paint, bottom: Point[], top: Point[]) {
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length
      this.face(c, bottom[i], bottom[j], top[j], top[i])
    }
  }

  cap(c: Paint, points: Point[]) {
    for (let i = 2; i < points.length; i++) this.face(c, points[0], points[i - 1], points[i])
  }

  box(c: Paint, x: number, y: number, z: number, w: number, h: number, l: number) {
    const rect = (height: number): Point[] => [
      [x - w / 2, height, z - l / 2], [x - w / 2, height, z + l / 2],
      [x + w / 2, height, z + l / 2], [x + w / 2, height, z - l / 2],
    ]
    const top = rect(y + h / 2)
    const bottom = rect(y - h / 2)
    this.join(c, bottom, top)
    this.cap(c, top)
    this.cap(c, bottom.reverse())
  }

  cylinder(c: Paint, x: number, y: number, z: number, top: number, base: number,
    h: number, axis: 'x' | 'y' | 'z' = 'y') {
    const geo = new CylinderGeometry(top, base, h, 16)
    if (axis === 'x') geo.rotateZ(-Math.PI / 2)
    if (axis === 'z') geo.rotateX(Math.PI / 2)
    geo.translate(x, y, z)
    const p = geo.getAttribute('position')
    const { r, g, b } = this.paint.set(c)
    const indices = geo.getIndex()!
    for (let i = 0; i < indices.count; i++) {
      const j = indices.getX(i)
      this.positions.push(p.getX(j), p.getY(j), p.getZ(j))
      this.colors.push(r, g, b)
    }
    geo.dispose()
  }

  bake() {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geo.computeVertexNormals()
    return geo
  }
}

// A horizontal cross-section with clipped corners. The nose points down -Z.
function profile(y: number, half: number, front: number, tail: number, bevel: number): Point[] {
  return [
    [-half + bevel, y, front], [-half, y, front + bevel],
    [-half, y, tail - bevel], [-half + bevel, y, tail],
    [half - bevel, y, tail], [half, y, tail - bevel],
    [half, y, front + bevel], [half - bevel, y, front],
  ]
}

export function toyCar({ id, color }: Driver, night: boolean) {
  const part = new Panels()
  const paint = new Color(color).multiplyScalar(night ? 2.4 : 1)
  const lip = paint.clone().lerp(new Color(white), .19)
  const dark = paint.clone().multiplyScalar(.53)
  const stripe = [white, 0xfed32c, carbon, white, 0xff8a30][id]
  const truck = id === 4
  const hatch = id === 1
  const muscle = id === 2
  const exotic = id === 3
  const nose = hatch ? -1.5 : -1.73
  const tail = hatch ? 1.48 : 1.69
  const belt = truck ? 1.03 : exotic ? .73 : .84
  const roof = belt + (hatch || truck ? .73 : .50)
  const glassFront = truck ? -1.16 : muscle ? -.48 : id === 0 || exotic ? -1.02 : -.85
  const glassRear = hatch ? 1.31 : truck ? .42 : 1.15
  const roofFront = glassFront + (hatch || truck ? .36 : muscle ? .51 : .79)
  const roofRear = glassRear - (truck ? .10 : hatch ? .16 : .40)
  const radius = truck ? .45 : hatch ? .35 : .38

  // Splitter, rocker panels, rolled shoulders and contrasting trim.
  const skirt = profile(.18, .92, nose - .06, tail + .03, .17)
  const sill = profile(.32, .91, nose - .04, tail, .15)
  const waist = profile(belt - .14, .94, nose, tail, .20)
  const deck = profile(belt, .84, nose + .09, tail - .03, .19)
  part.join(carbon, skirt, sill)
  part.join(paint, sill, waist)
  part.join(paint, waist, deck)
  part.cap(paint, deck)
  part.box(carbon, 0, .39, nose - .029, .83, .20, .06)
  part.box(carbon, 0, .42, tail, 1.36, .25, .06)
  for (const sign of [-1, 1]) {
    part.box(dark, sign * .928, .34, 0, .07, .14, 1.34)
    part.box(stripe, sign * .936, .49, 0, .032, .10, 1.26)
    part.box(carbon, sign * .573, belt - .18, nose + .065, .42, .24, .21)
    part.box(new Color(2.5, 2.5, 1.9), sign * .578, belt - .126, nose + .042, .36, .16, .21)
    part.box(carbon, sign * .48, belt - .19, tail - .003, .50, .26, .092)
    for (const x of [.33, .50, .65]) {
      part.box(new Color(3.2, .055, .019), sign * x, belt - .166, tail + .028, .12, .14, .059)
    }
    part.cylinder(chrome, sign * .51, .28, tail + .034, .10, .10, .14, 'z')
    part.cylinder(carbon, sign * .51, .28, tail + .102, .066, .066, .012, 'z')

    // Deep wheels, alloy rim lips and race-coloured hubs.
    for (const z of [nose + .58, tail - .55]) {
      const hub = truck ? .91 : .835
      const rim = truck ? 0x777e8a : muscle || hatch ? 0xe9ae48 : chrome
      part.cylinder(rubber, sign * hub, radius, z, radius, radius, .34, 'x')
      part.cylinder(carbon, sign * (hub + .17), radius, z, radius * .88, radius * .88, .04, 'x')
      part.cylinder(rim, sign * (hub + .19), radius, z, radius * .68, radius * .68, .018, 'x')
      part.cylinder(rubber, sign * (hub + .202), radius, z, radius * .51, radius * .51, .015, 'x')
      part.cylinder(rim, sign * (hub + .212), radius, z, .077, .077, .016, 'x')
      part.box(paint, sign * .866, radius * 2 + .02, z, .19, .092, .58)
    }

    part.box(carbon, sign * .88, belt + .074, glassFront + .26, .23, .102, .146)
    part.box(paint, sign * .91, belt + .114, glassFront + .252, .19, .074, .161)
    part.box(lip, sign * .761, belt + .012, nose + .54, .031, .016, .64)
  }
  part.box(white, 0, .49, tail + .038, .38, .14, .035)

  // Tinted wraparound canopy with a baked-in diagonal glint.
  const windows = profile(belt, .77, glassFront, glassRear, .13)
  const top = profile(roof - .064, .64, roofFront, roofRear, .09)
  const lid = profile(roof, .58, roofFront + .025, roofRear - .025, .09)
  part.join(0x10213a, windows, top)
  part.join(lip, top, lid)
  part.cap(paint, lid)
  for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7]]) {
    part.face(paint, windows[a], windows[b], top[b], top[a])
  }
  part.face(0x346384, [-.56, belt + .01, glassFront - .002], [-.14, roof - .068, roofFront - .013],
    [.04, roof - .068, roofFront - .013], [-.30, belt + .01, glassFront - .002])
  part.face(0x31516a, [.42, belt + .01, glassRear + .003], [.14, roof - .068, roofRear + .012],
    [-.16, roof - .068, roofRear + .012], [.08, belt + .01, glassRear + .003])

  const stripes = hatch ? [.32] : truck ? [-.41, .41] : [-.154, .154]
  for (const x of stripes) {
    const w = hatch ? .26 : .214
    const bands = [
      [belt, nose + .09, glassFront], [roof, roofFront + .027, roofRear - .027],
      [belt, glassRear, tail - .03],
    ]
    for (const [y, a, b] of bands) part.box(stripe, x, y + .009, (a + b) / 2, w, .014, b - a)
  }

  if (id === 0) {
    part.box(carbon, 0, belt + .064, -1.20, .58, .092, .30)
    part.box(paint, 0, belt + .134, -1.20, .62, .052, .33)
    for (const x of stripes) part.box(stripe, x, belt + .166, -1.20, .214, .014, .33)
    const z = (roofFront + roofRear) / 2
    part.cylinder(white, 0, roof + .021, z, .407, .407, .013)
    part.box(carbon, 0, roof + .036, z - .17, .41, .011, .108)
    part.face(carbon, [.07, roof + .042, z - .17], [-.156, roof + .042, z + .237],
      [-.012, roof + .042, z + .237], [.205, roof + .042, z - .17])
  } else if (muscle) {
    part.box(carbon, 0, belt + .08, -1.01, .58, .14, .65)
    part.box(0x566271, 0, belt + .136, -1.04, .62, .05, .61)
  } else if (truck) {
    part.box(carbon, 0, belt + .043, 1.05, 1.31, .092, 1.02)
    for (let i = -2; i <= 2; i++) part.box(0x42506a, i * .241, belt + .10, 1.05, .05, .03, .88)
    part.box(carbon, 0, roof + .088, -.04, 1.28, .127, .18)
    for (let i = -2; i <= 2; i++) part.cylinder(white, i * .24, roof + .126, -.12, .102, .102, .12, 'z')
  } else if (hatch) {
    part.box(0x22334b, -.083, roof + .064, .447, .544, .129, .43)
    part.box(white, -.083, roof + .124, .455, .546, .031, .46)
  }
  if (!truck && !muscle) {
    const y = hatch ? roof + .052 : belt + .32
    const width = hatch ? .81 : exotic ? 1.04 : .958
    for (const side of [-1, 1]) {
      part.box(carbon, side * .56, (y + belt) / 2, tail - .18, .067, y - belt, .137)
      part.box(paint, side * width, y + .034, tail - .108, .077, .186, .396)
    }
    part.box(carbon, 0, y, tail - .113, width * 2, .09, .31)
    part.box(paint, 0, y + .035, tail + .029, width * 2, .058, .073)
  }
  if (exotic) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) part.box(carbon, .53 * side, belt + .018, -1.34 + i * .11, .26, .026, .067)
    }
  }
  return part.bake()
}

export function trafficCone(night: boolean) {
  const p = new Panels()
  p.box(carbon, 0, .095, 0, 1.11, .18, 1.11)
  const levels = [.17, .51, .72, .93, 1.14, 1.34]
  const orange = night ? new Color(2.6, .24, .008) : 0xff5807
  const reflective = night ? new Color(2, 1.95, 1.72) : white
  const width = (y: number) => .535 - y * .32
  for (let i = 0; i < levels.length - 1; i++) {
    const a = levels[i], b = levels[i + 1]
    p.cylinder(i % 2 ? reflective : orange, 0, (a + b) / 2, 0, width(b), width(a), b - a)
  }
  p.cylinder(0x6a2008, 0, 1.346, 0, .063, .063, .008)
  return p.bake()
}
