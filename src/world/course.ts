import { Group, Material, type MeshLambertMaterial } from 'three'
import type { Frame, Track } from '../types'
import { Batch, point } from './geometry'

const white = 0xfffcf0
const red = 0xf72732
const dark = 0x16213b

export function place(b: Batch, f: Frame, make: () => void, turn = 0) {
  const { pos, right } = f
  b.local(pos.x, pos.y, pos.z, Math.atan2(-right.z, right.x) + turn, make)
}

function vert(f: Frame, x: number, h: number) {
  const p = f.pos.clone().addScaledVector(f.right, x)
  p.y += h
  return p
}

function start(b: Batch, t: Track) {
  const size = (t.width - 2) / 24
  place(b, t.at(0), () => {
    for (let i = 0; i < 24; i++) {
      for (let j = 0; j < 3; j++)
        b.box(
          (i + j) % 2 === 0 ? white : 0x101521,
          (i - 11.5) * size,
          0.011,
          (j - 1) * size,
          size,
          0.018,
          size,
          t.id === 2 ? b.glow : b.solid,
        )
    }
    for (const sign of [-1, 1]) {
      b.box(white, 0, 0.012, sign * (1.5 * size + 0.065), 14, 0.02, 0.13)
      b.local(sign * 9, 0, 0, 0, () => {
        b.box(dark, 1.2 * sign, 0.28, 0, 3.8, 0.87, 1.7)
        b.box(red, 1.2 * sign, 0.75, 0, 3.8, 0.15, 1.7, b.glow)
        b.drum(0xdde8ee, 0, 3.3, 0, 0.13, 6.6)
        b.sphere(0xffbf36, 0, 6.58, 0, 0.42, 0.42, 0.42)
        for (let i = 0; i < 7; i++) {
          const z = (v: number) => Math.sin(v * 0.87) * 0.32
          for (let j = 0; j < 4; j++) {
            const x = sign * i * 0.54,
              x2 = sign * (i + 1) * 0.54
            const y = 6.3 - j * 0.54,
              y2 = y - 0.54
            b.quad(
              (i + j) % 2 === 0 ? white : 0x10121e,
              point(x, y, z(i)),
              point(x2, y, z(i + 1)),
              point(x2, y2, z(i + 1)),
              point(x, y2, z(i)),
              t.id === 2 ? b.glow : b.solid,
            )
          }
        }
      })
    }
  })
  for (const [s, x] of [
    [-3, -2.5],
    [-5, 2.5],
    [-10, -2.5],
    [-12, 2.5],
    [-17, -2.5],
  ]) {
    place(b, t.at(s, x), () => {
      b.box(white, 0, 0.013, -2, 3.2, 0.018, 0.14)
      for (const sign of [-1, 1]) b.box(white, sign * 1.52, 0.013, -1.47, 0.16, 0.018, 1)
    })
  }
}

// High-contrast marker boards sit on the outside of curves and are canted
// toward oncoming cars so their arrows remain legible on a steep camera.
function board(b: Batch, t: Track, s: number, side: number) {
  const night = t.id === 2
  place(
    b,
    t.at(s, side * 9.85),
    () => {
      b.box(dark, 0, 1.3, 0, 0.18, 2.5, 0.18)
      b.local(
        0,
        2.65,
        0,
        0,
        () => {
          const c = night ? 0xff1889 : 0xffc72b
          b.box(c, 0, 0, 0, 3.8, 1.96, 0.21, night ? b.glow : b.solid)
          b.box(0x12162b, 0, 0, 0.12, 3.55, 1.74, 0.06)
          for (const x of [-1.17, 0.07]) {
            for (const y of [-0.66, 0.66]) {
              b.quad(
                c,
                point(x * -side, y, 0.19),
                point((x + 0.54) * -side, y, 0.19),
                point((x + 1.12) * -side, 0, 0.19),
                point((x + 0.58) * -side, 0, 0.19),
                b.glow,
              )
            }
          }
        },
        0,
        -0.44,
      )
    },
    -side * 0.82,
  )
}

function inSpan(s: number, intervals: [number, number][]) {
  return intervals.some(([a, z]) => s >= a && s < z)
}

export interface PaintSet {
  solid: Material
  glow: Material
  road: Material
  halo?: Material
  windows?: Material
}

export function course(group: Group, t: Track, paints: PaintSet) {
  const { solid, glow, road, halo } = paints
  const n = Math.ceil(t.length / 2.5) * 2
  const tiles = Math.round(t.length / 32)
  const half = t.width / 2
  const night = t.id === 2
  const alpine = t.id === 3
  const b = new Batch(solid, glow)
  start(b, t)
  for (let i = 0; i < n; i++) {
    const s = (i * t.length) / n
    const a = t.at(s),
      d = t.at(((i + 1) * t.length) / n)
    const v = (i * tiles) / n,
      w = ((i + 1) * tiles) / n
    const bridge = inSpan(s, t.bridges),
      tunnel = inSpan(s, t.tunnels)
    b.quad(
      tunnel ? 0xa9b8de : 0xffffff,
      vert(a, -half, 0),
      vert(a, half, 0),
      vert(d, half, 0),
      vert(d, -half, 0),
      road,
      [0, v, 1, v, 1, w, 0, w],
    )
    for (const side of [-1, 1]) {
      const strip = (c: number, l: number, y: number, r: number, h: number, mat = solid) =>
        b.quad(
          c,
          vert(a, l * side, y),
          vert(a, r * side, h),
          vert(d, r * side, h),
          vert(d, l * side, y),
          mat,
          mat === halo ? [0, 0, 0, 1, 1, 1, 1, 0] : undefined,
        )
      const curb = Math.floor(i / 2) % 2 === 0 ? red : white
      const inner = half - 0.68
      strip(curb, inner, 0.012, inner + 0.09, 0.19)
      strip(curb, inner + 0.09, 0.19, half, 0.19)
      strip(curb, half, 0.19, half + 0.1, 0.015)
      strip(dark, half + 0.1, 0.015, half + 0.1, -0.28)
      if (night) {
        const c = side === 1 ? 0x00e2ff : 0xff1a93
        strip(dark, 8.35, -0.24, 8.35, 0.93)
        strip(c, 8.35, 0.93, 8.72, 0.93, glow)
        strip(c, 8.31, 0.47, 8.31, 0.66, glow)
        strip(0x5559ac, 8.72, 0.93, 8.72, -0.24)
        strip(c, 3, 0.026, 7.36, 0.026, halo)
        strip(c, 12, -0.17, 8.4, -0.17, halo)
      } else if (bridge) {
        strip(0xc5202a, 8.1, -0.15, 8.1, -1.18)
        strip(0xff6327, 8.1, -1.18, 8.34, -1.18)
        strip(0xda2b2b, 8.34, -1.18, 8.34, -1.57)
      } else if (alpine) {
        const edge = (u: number) => 12 + Math.sin(u * 0.32) * 1.3 + Math.sin(u * 0.66) * 0.6
        const l = edge(s),
          r = edge(((i + 1) * t.length) / n)
        b.quad(
          0x96bf4e,
          vert(a, 7.9 * side, -0.16),
          vert(a, l * side, -0.16),
          vert(d, r * side, -0.16),
          vert(d, 7.9 * side, -0.16),
        )
        b.quad(
          [0x82736f, 0x897878, 0x998883, 0x8c7c75][i % 4],
          vert(a, l * side, -0.16),
          vert(a, (l + 3) * side, -14),
          vert(d, (r + 3) * side, -14),
          vert(d, r * side, -0.16),
        )
      }
      if (tunnel) {
        strip(0x3c4659, 8.35, -0.26, 8.35, 3.55)
        strip(0xffb03e, 8.32, 0.42, 8.32, 0.58, glow)
        strip(0xff993a, 5, 0.026, 7.33, 0.026, halo)
      }
    }
    if (i % 5 === 0 && !tunnel && !bridge && Math.abs(a.curvature) > 0.017)
      board(b, t, s, -Math.sign(a.curvature))
    if (i % 32 === 31) b.finish(group)
  }
  b.finish(group)
}

export function bridges(group: Group, t: Track, paints: PaintSet) {
  const b = new Batch(paints.solid, paints.glow)
  for (const [from, to] of t.bridges) {
    const n = Math.round((to - from) / 4)
    for (const side of [-1, 1]) {
      function span(i: number, y: number) {
        const p = t.at(from + ((to - from) * i) / n, 8.28 * side).pos
        p.y += y
        return p
      }
      for (let i = 0; i <= n; i++) {
        const support = i % 6 === 0
        if (support) {
          const pos = span(i, -6)
          b.box(0xaaa19b, pos.x, pos.y - 1.6, pos.z, 2.3, 14, 2.7)
        }
        const h = support ? 4.7 : 1.75
        const top = span(i, h),
          base = span(i, -0.45)
        b.beam(0xee3425, base, top, support ? 0.6 : 0.19)
        b.beam(0xffe7a5, top, span(i, h + 0.22), support ? 0.65 : 0.26, 0.27, b.glow)
        if (i < n) {
          const height = (i + 1) % 6 === 0 ? 4.7 : 1.75
          b.beam(0xff452c, top, span(i + 1, height), 0.23)
          b.beam(0xca2021, span(i, 1.16), span(i + 1, 1.16), 0.32)
          b.beam(0xff4a32, span(i, -0.83), span(i + 1, -0.83), 0.54)
          b.beam(0xec3529, span(i, i % 2 ? -0.83 : -5), span(i + 1, i % 2 ? -5 : -0.83), 0.53)
        }
      }
    }
    b.finish(group)
  }
}

export function tunnel(
  group: Group,
  t: Track,
  paints: PaintSet,
  from: number,
  to: number,
  roof: MeshLambertMaterial,
) {
  const b = new Batch(paints.solid, paints.glow)
  const top = new Batch(roof, paints.glow)
  for (let s = from; s < to; s += 3) {
    const a = t.at(s),
      d = t.at(Math.min(to, s + 3))
    top.quad(0x72804b, vert(a, -10, 5.4), vert(a, 10, 5.4), vert(d, 10, 5.4), vert(d, -10, 5.4))
    place(b, a, () => {
      for (const sign of [-1, 1]) {
        b.box(0x5d6576, sign * 9, 1.6, 0, 1.3, 4.2, 3.8)
        b.box(0xffd17c, sign * 8.46, 3.74, 0, 0.31, 0.16, 2.23, b.glow)
        b.box(0xffd17c, sign * 8.25, 2.88, 0, 0.27, 1.6, 0.19, b.glow)
        b.rock(0x7d777a, sign * 12, 1.7, 0, 5.3, 7.7, 7)
        b.rock(0x647544, sign * 12, 5, 0, 4.3, 1.8, 5.7)
      }
    })
    place(top, a, () => {
      top.box(0x515864, 0, 6.54, s === from ? -0.63 : 0, 19.5, 1.05, 3.55)
      if (s > from + 3 && s < to - 3) {
        for (const sign of [-1, 1]) top.rock(0x869958, sign * 4, 6.4, 0, 12, 4 + Math.sin(s) * 2, 9)
      }
    })
  }
  for (const s of [from, to]) {
    place(b, t.at(s), () => {
      for (const sign of [-1, 1]) {
        b.box(0xe4ddca, sign * 9, 1.9, 0, 1.72, 4.6, 1.2)
        b.box(0x171f35, sign * 9, 1.68, 0, 1.79, 3.55, 1.3)
        for (let k = 0; k < 4; k++) b.box(0xffc632, sign * 9, 0.11 + 0.89 * k, 0, 1.82, 0.38, 1.34)
      }
    })
    place(top, t.at(s), () => {
      // Arched stone portals spanning the two traffic lanes.
      const bend = (x: number) => 3.55 + 2.55 * Math.sqrt(1 - (x / 9) ** 2)
      for (let i = -9; i < 9; i++) {
        const a = bend(i),
          d = bend(i + 1)
        const col = i % 2 ? 0xf2e5cf : 0xe6d4bb
        for (const z of [-1.58, 1.58]) {
          top.quad(col, point(i, a, z), point(i + 1, d, z), point(i + 1, 7.54, z), point(i, 7.54, z))
          top.quad(
            i % 2 ? red : white,
            point(i, a, z * 1.01),
            point(i + 1, d, z * 1.01),
            point(i + 1, d + 0.54, z * 1.01),
            point(i, a + 0.54, z * 1.01),
          )
        }
      }
      top.box(0xe9e5d6, 0, 7.29, 0, 20, 0.5, 3.14)
      for (let i = -9; i < 10; i++) top.box(i % 2 ? red : white, i, 7.55, 0.63, 1, 0.04, 0.62)
      for (const sign of [-1, 1]) top.box(0xf6e6c8, sign * 9.38, 4.87, 0, 1.34, 4.52, 3.1)
    })
  }
  b.finish(group)
  top.finish(group)
}
