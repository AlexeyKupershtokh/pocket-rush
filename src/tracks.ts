import { Vector3 } from 'three'
import type { Frame, Track } from './types'

// Control polygons for uniform cubic B-splines. The first, second and final
// vertices form a straight through the start line. Units are toy car metres.
type Point = [x: number, z: number, height?: number]
const layouts: Point[][] = [
  [
    [0, 0], [0, -90], [10, -156], [84, -187], [164, -139],
    [235, -167], [287, -129], [285, -53], [242, -13],
    [227, 41], [256, 91], [171, 130], [109, 94], [50, 123], [0, 90],
  ],
  [
    [0, 0], [0, -80], [-47, -156], [-130, -166], [-152, -114],
    [-123, -65], [-174, -37], [-222, -98], [-288, -67],
    [-284, 25], [-231, 82], [-168, 48], [-105, 50], [-68, 139], [0, 80],
  ],
  [
    [0, 0], [0, -75], [0, -155], [80, -155], [80, -84],
    [154, -84], [154, -183], [238, -183], [238, -94], [238, -18],
    [154, -18], [154, 49], [229, 49], [229, 121], [136, 121],
    [70, 121], [0, 121], [0, 75],
  ],
  [
    [0, 0], [0, -80], [0, -162, 3], [88, -162, 5], [167, -162, 5],
    [251, -162, 3], [270, -91], [209, -42], [153, -70, 2],
    [90, -70, 4], [90, 8, 5], [182, 8, 5], [241, 53, 3],
    [187, 127], [100, 145], [0, 147], [0, 80],
  ],
]

function spline(points: Point[], segment: number, t: number) {
  const u = 1 - t
  const weights = [u ** 3, 4 - 6 * t * t + 3 * t ** 3, 4 - 6 * u * u + 3 * u ** 3, t ** 3]
  const p = new Vector3()
  for (let k = 0; k < weights.length; k++) {
    const [x, z, y = 0] = points[(segment + k - 1 + points.length) % points.length]
    const w = weights[k] / 6
    p.x += x * w
    p.y += y * w
    p.z += z * w
  }
  return p
}

// Equal arc length samples keep lookups cheap in the 120 Hz simulation.
// The C2 spline keeps steering and the following camera smooth at the knots.
function buildFrames(points: Point[]) {
  const path = [spline(points, 0, 0)]
  const arc = [0]
  for (let i = 0; i < points.length; i++) {
    for (let k = 1; k <= 128; k++) {
      const p = spline(points, i, k / 128)
      arc.push(arc[arc.length - 1] + p.distanceTo(path[path.length - 1]))
      path.push(p)
    }
  }
  const length = arc[arc.length - 1]
  const count = Math.ceil(length * 2)
  const step = length / count
  let j = 1
  const positions = Array.from({ length: count }, (_, i) => {
    const s = i * step
    while (arc[j] < s) j++
    const t = (s - arc[j - 1]) / (arc[j] - arc[j - 1])
    return path[j - 1].clone().lerp(path[j], t)
  })
  const directions = positions.map((_, i) =>
    positions[(i + 1) % count].clone().sub(positions[(i + count - 1) % count]).normalize(),
  )
  const frames = positions.map((pos, i) => {
    const forward = directions[i]
    const right = new Vector3(-forward.z, 0, forward.x).normalize()
    const delta = directions[(i + 1) % count].clone().sub(directions[(i + count - 1) % count])
    return { pos, forward, curvature: delta.dot(right) / (2 * step) }
  })
  return { length, frames }
}

export function createTrack(id: number): Track {
  if (!Number.isInteger(id) || !layouts[id]) throw new RangeError('Invalid track id')
  const { length, frames } = buildFrames(layouts[id])
  return {
    id,
    length,
    width: 16,
    bridges: id === 3 ? [[207, 303], [700, 772]] : [],
    tunnels: id === 3 ? [[40, 100], [930, 1002]] : [],
    at(s: number, offset = 0): Frame {
      const f = (((s % length) + length) % length) * frames.length / length
      const i = Math.floor(f)
      const t = f - i
      const a = frames[i % frames.length]
      const b = frames[(i + 1) % frames.length]
      const forward = a.forward.clone().lerp(b.forward, t).normalize()
      const right = new Vector3(-forward.z, 0, forward.x).normalize()
      const pos = a.pos.clone().lerp(b.pos, t).addScaledVector(right, offset)
      return { pos, forward, right, curvature: a.curvature + t * (b.curvature - a.curvature) }
    },
  }
}
