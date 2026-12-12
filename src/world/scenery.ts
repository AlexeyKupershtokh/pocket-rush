import { CylinderGeometry, type Group, type Material } from 'three'
import type { Track } from '../types'
import { place, type PaintSet } from './course'
import { Batch, point, randomSeed, tau } from './geometry'

const halfPi = Math.PI / 2
const red = 0xee3137,
  gold = 0xffbd17,
  blue = 0x1870cb,
  green = 0x37b76f,
  milk = 0xfff9df
const charcoal = 0x272d43,
  steel = 0x9ca8b5,
  silver = 0xdce9ee
const toy = [red, gold, blue, green, 0x04bedd, 0xf57828]
const prism = new CylinderGeometry(0.5, 0.5, 1, 6)
const taper = new CylinderGeometry(0.12, 0.5, 1, 6)
const leaf = 0x4ab431

function pencil(b: Batch, c: number, h: number, r: number) {
  b.stamp(prism, c, 0, h * 0.5, 0, r * 2, h, r * 2)
  b.stamp(taper, 0xffd294, 0, h + r * 1.52, 0, r * 2, r * 3.04, r * 2)
  b.cone(charcoal, 0, h + r * 3.38, 0, r * 0.26, r * 0.79)
  b.drum(0xff7981, 0, -r * 1.7, 0, r, r * 1.8)
  b.drum(steel, 0, -r * 0.36, 0, r * 1.06, r * 1.44)
  for (const k of [-0.88, -0.53, 0.1]) b.drum(silver, 0, k * r, 0, r * 1.1, r * 0.14)
}

function block(b: Batch, c: number, x: number, y: number, z: number, size: number) {
  b.box(c, x, y + size * 0.5, z, size, size, size)
  b.box(c, x, y + 0.05, z, size + 0.04, 0.1, size + 0.04)
}

function bolt(b: Batch, x: number, z: number, size: number) {
  b.stamp(prism, steel, x, size * 0.24, z, size, size * 0.48, size)
  b.drum(charcoal, x, size * 0.48, z, size * 0.24, size * 0.04)
}

function desk(b: Batch, k: number, c: number) {
  switch (k) {
    case 0:
      b.local(-0.6, 0.68, 3.8, 0, () => pencil(b, gold, 9, 0.68), 0, -halfPi)
      b.local(1.1, 0.61, 4.7, -0.14, () => pencil(b, c, 8, 0.61), 0, -halfPi)
      break
    case 1:
      block(b, red, -1.3, 0, 0, 2.7)
      block(b, gold, 1.45, 0, 0, 2.7)
      b.local(0, 2.69, 0, 0.24, () => block(b, blue, 0, 0, 0, 2.6))
      b.local(0, 5.25, 0, -0.18, () => b.cone(green, 0, 1.24, 0, 2.1, 2.55))
      break
    case 2:
      b.drum(c, 0, 2.3, 0, 2.31, 4.6)
      b.drum(charcoal, 0, 4.61, 0, 2.16, 0.06)
      for (const y of [0.13, 0.6, 3.9, 4.4]) b.drum(silver, 0, y, 0, 2.36, 0.15)
      for (let i = 0; i < 5; i++) {
        b.local(0, 1, 0, (i * tau) / 5, () => pencil(b, toy[i], 5.9 + Math.sin(i * 3.7), 0.4), 0.35)
      }
      break
    case 3:
      b.box(steel, 0, 0.36, 0, 1.18, 0.72, 8)
      b.box(0x697586, 0, 0.736, 0, 0.57, 0.03, 4.8)
      for (const sign of [-1, 1]) {
        b.drum(steel, 0, 0.36, sign * 3.91, 1.57, 0.72)
        b.stamp(prism, charcoal, 0, 0.73, sign * 3.91, 1.7, 0.05, 1.7)
      }
      bolt(b, 2.7, -1, 1.8)
      bolt(b, -1.8, 1, 1.29)
      break
    case 4:
      b.box(0xffc15c, 0, 0.14, 0, 2.7, 0.28, 13)
      for (let j = 0; j <= 40; j++) {
        const w = j % 5 === 0 ? 1.1 : 0.51
        b.box(0x572f2a, -1.34 + w * 0.5, 0.29, j * 0.3 - 6, w, 0.025, 0.052)
      }
      b.local(2.4, 0.48, 3.35, 0.03, () => pencil(b, c, 6, 0.48), 0, -halfPi)
      break
    case 5:
      for (let j = 0; j < 3; j++) {
        b.local(0, j * 1.04, 0, j * 0.16, () => {
          b.box(milk, 0, 0.52, 0, 5.6, 0.94, 7.95)
          const col = toy[(j + 2 + toy.indexOf(c)) % toy.length]
          b.box(col, -2.81, 0.51, 0, 0.32, 1, 8.34)
          b.box(col, 0, 0.11, 0, 6, 0.22, 8.3)
          b.box(col, 0, 0.99, 0, 6, 0.19, 8.3)
        })
      }
      b.box(milk, 0, 3.19, -1.34, 3.2, 0.06, 1.5)
      b.box(0xb9a797, 0, 3.24, -1.49, 2.5, 0.04, 0.09)
      b.box(0xb9a797, 0, 3.24, -1.18, 2.5, 0.04, 0.09)
      b.local(-1.1, 3.57, 1.72, -1.26, () => pencil(b, c, 3, 0.4), 0, -halfPi)
      break
    default:
      b.box(0xb76735, 0, 0.75, 0.2, 1.12, 1, 9.3)
      b.box(0x313344, 0, 0.76, 3.2, 1.25, 1.21, 3.8)
      b.box(steel, 0, 0.93, -3.96, 4.34, 1.86, 1.86)
      b.local(1.97, 0.94, -3.96, 0, () => b.drum(silver, 0, 0, 0, 1.09, 1.32), halfPi)
      for (let j = 0; j < 5; j++) b.box(c, 0, 0.77, 2.23 + j * 0.5, 1.27, 1.23, 0.12)
      bolt(b, 2.56, 0.86, 1.55)
  }
}

function palm(b: Batch, h: number) {
  const x = (u: number) => Math.sin(u * 1.72) * 1.8
  for (let i = 0; i < 7; i++)
    b.beam(
      i % 2 ? 0xa9592a : 0xbf7433,
      point(x(i / 7), (i * h) / 7, 0),
      point(x((i + 1) / 7), ((i + 1) * h) / 7 + 0.15, 0),
      1.1 - i * 0.069,
    )
  b.local(x(1), h, 0, 0, () => {
    for (let i = 0; i < 9; i++) {
      const col = [0x23993c, 0x48ce36, 0x80e53e][i % 3]
      b.local(0, 0, 0, (i * tau) / 9, () => {
        const raised = i % 2 === 0
        const reach = raised ? 4.7 : 3.9
        const mid = raised ? 1 : 0.1
        for (const sign of [-1, 1]) {
          b.quad(
            col,
            point(),
            point(0, mid, reach * 0.45),
            point(sign, mid - 0.45, reach * 0.54),
            point(sign * 0.59, 0.1, 0.79),
          )
          b.quad(
            col,
            point(0, mid, reach * 0.45),
            point(0, mid - 1.42, reach),
            point(sign * 0.45, mid - 1.16, reach * 0.84),
            point(sign, mid - 0.45, reach * 0.54),
          )
        }
      })
    }
    for (const sign of [-1, 1]) b.sphere(0x955025, sign * 0.55, -0.53, 0, 1.05, 1.29, 0.94)
  })
}

function umbrella(b: Batch, c: number) {
  b.drum(milk, 0, 1.75, 0, 0.1, 3.5)
  for (let i = 0; i < 12; i++) {
    const col = i % 2 === 0 ? c : milk
    const pt = (j: number, r: number, h: number) =>
      point(Math.cos((j * tau) / 12) * r, h, Math.sin((j * tau) / 12) * r)
    b.quad(col, pt(i, 0.04, 4), pt(i, 3.05, 3), pt(i + 1, 3.05, 3), pt(i + 1, 0.04, 4))
    b.quad(col, pt(i, 3.05, 3), pt(i, 3.05, 2.59), pt(i + 1, 3.05, 2.59), pt(i + 1, 3.05, 3))
  }
  b.sphere(milk, 0, 4, 0, 0.3, 0.32, 0.3)
  b.local(2.31, 0, 2.15, 0.42, () => {
    for (const sign of [-1, 1]) {
      b.beam(0xb4713c, point(sign, 2, -1.96), point(sign, 0, 0.46), 0.12)
      b.beam(0xb4713c, point(sign, 0, -1.65), point(sign, 0.85, 1.5), 0.12)
    }
    for (let k = 0; k < 7; k++) {
      const x = -0.97 + k * 0.276
      const color = k % 2 ? milk : blue
      b.quad(
        color,
        point(x, 0.85, 1.46),
        point(x + 0.28, 0.85, 1.46),
        point(x + 0.28, 0.7, -0.51),
        point(x, 0.7, -0.51),
      )
      b.quad(
        color,
        point(x, 0.7, -0.51),
        point(x + 0.28, 0.7, -0.51),
        point(x + 0.28, 1.94, -1.95),
        point(x, 1.94, -1.95),
      )
    }
  })
}

function shrubs(b: Batch) {
  for (let i = 0; i < 7; i++) {
    b.local(0, 0, 0, (i * tau) / 7, () => b.rock(i % 2 ? 0x48aa34 : leaf, 0, 0.45, 1.11, 1.59, 1.65, 3))
  }
  for (const sign of [-1, 1]) {
    const c = sign < 0 ? red : gold
    b.rock(c, sign * 0.67, 1.57, 0, 1.3, 1, 1.3)
    b.sphere(milk, sign * 0.67, 1.93, 0, 0.44, 0.47, 0.45)
  }
}

function sail(b: Batch, c: number) {
  b.sphere(milk, 0, 0.23, 0, 3.1, 2, 8)
  b.box(c, 0, 0.8, 0, 2, 1, 4.5)
  b.drum(steel, 0, 4, 0, 0.11, 7)
  b.quad(c, point(0, 7.47, -0.15), point(-0.19, 7.15, -0.29), point(-0.4, 1.92, -3.51), point(0, 1.92, -0.15))
  b.quad(milk, point(0, 7.16, 0.15), point(0.17, 6.83, 0.34), point(0.64, 1.92, 2.94), point(0, 1.92, 0.15))
}

function building(b: Batch, h: number, c: number, windows: Material) {
  b.box(0xffffff, 0, h / 2, 0, 9, h, 9, windows)
  b.box(0x1d2347, 0, h, 0, 9.33, 0.46, 9.3)
  b.box(c, 0, h - 0.58, 0, 9.23, 0.43, 9.23, b.glow)
  b.box(c, 0, 0.49, 0, 9.17, 0.54, 9.17, b.glow)
  if (h % 3 < 1) {
    b.box(0x42416a, 0.7, h + 0.69, 0, 3.55, 1.16, 4.9)
    for (const j of [-1, 0, 1]) b.box(0x1b1f44, 0.7, h + 1.29, j, 2.99, 0.11, 0.44)
  } else if (h % 3 < 2) {
    b.drum(c, 0, h + 0.25, 0, 2.65, 0.13, b.glow)
    b.drum(0x1d2347, 0, h + 0.35, 0, 2.42, 0.09)
    for (const j of [-1, 1]) b.box(c, j, h + 0.42, 0, 0.41, 0.09, 2.88, b.glow)
    b.box(c, 0, h + 0.42, 0, 1.64, 0.09, 0.38, b.glow)
  } else {
    b.box(0x272d57, 0.58, h + 0.88, -0.41, 5.6, 1.57, 5.6)
    b.box(c, 0.58, h + 1.55, -0.41, 5.8, 0.29, 5.8, b.glow)
    b.drum(0x7176a8, 0.58, h + 2.34, -0.41, 0.12, 3.24)
    b.drum(red, 0.58, h + 4.04, -0.41, 0.26, 0.31, b.glow)
  }
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) b.box(c, i * 4.49, h * 0.51, j * 4.49, 0.18, h, 0.18, b.glow)
  }
}

function pine(b: Batch, h: number) {
  b.drum(0x614133, 0, 1.42, 0, 0.44, 3.25)
  b.cone(0x076253, 0, h * 0.47, 0, h * 0.3, h * 0.61)
  b.cone(0x1b8c48, 0, h * 0.64, 0, h * 0.254, h * 0.53)
  b.cone(0x5ab52e, 0, h * 0.83, 0, h * 0.193, h * 0.56)
}

export function scenery(group: Group, t: Track, paints: PaintSet) {
  const b = new Batch(paints.solid, paints.glow)
  const rand = randomSeed(937 + t.id)
  const colors = [0xff2183, 0x09ecff, 0xa358ff, 0x30aaff]
  const count = Math.floor(t.length / 13)
  for (let i = 0; i < count; i++) {
    for (const sign of [-1, 1]) {
      const s = ((i + (sign === 1 ? 0.4 : 0)) * t.length) / count
      const k = i + (sign < 0 ? 2 : 0)
      const c = toy[Math.floor(rand() * toy.length)]
      const side = (x: number) => t.at(s, sign * x)
      const turningIn = side(0).curvature * sign > 0.02
      if (t.id === 0) {
        const dist = 14.75 + rand() * 1.7
        place(
          b,
          side(dist),
          () => {
            b.local(0, -0.23, 0, 0, () => desk(b, k % 7, c))
          },
          (rand() - 0.5) * 0.8,
        )
        if (!turningIn) {
          place(
            b,
            side(27 + rand() * 6),
            () => {
              b.local(0, -0.23, 0, 0, () => desk(b, (k + 4) % 7, c))
            },
            rand() * tau,
          )
        }
        place(b, t.at(s + 4, 10.32 * sign), () => bolt(b, 0, 0, 1.15))
      } else if (t.id === 1) {
        place(
          b,
          side(13.36),
          () => {
            b.local(0, -0.23, 0, 0, () => {
              if (k % 4 === 0) umbrella(b, k % 8 === 0 ? red : gold)
              else if (k % 4 === 2) shrubs(b)
              else palm(b, 5 + rand() * 2.4)
            })
          },
          rand() * tau,
        )
        const x = sign * (11.05 + rand() * 2)
        place(b, t.at(s + 5, x), () => {
          if (k % 3 === 0) shrubs(b)
          else b.rock(0xb29983, 0, 0.16, 0, 2.71, 1.35, 1.73)
        })
        if (!turningIn && k % 4 === 2) {
          place(b, side(26.5), () => sail(b, k % 8 === 2 ? gold : red), rand() * tau)
        }
      } else if (t.id === 2) {
        const color = colors[(k + Math.floor(rand() * 2)) % 4]
        place(b, side(16.6 + rand()), () => building(b, 4.2 + rand() * 3.65, color, paints.windows!))
        if (!turningIn) {
          place(
            b,
            side(29 + rand() * 3.3),
            () => building(b, 10 + rand() * 14, colors[k % 4], paints.windows!),
            0.2,
          )
        }
      } else {
        const skip = [...t.bridges, ...t.tunnels].some(([lo, hi]) => s > lo - 2 && s < hi + 2)
        if (!skip) {
          for (const j of [0, 5.4]) {
            if (s + j < 3 || s + j > t.length - 3) continue
            place(b, t.at(s + j, sign * 11.88), () => {
              b.rock(0x868485, 0.05, -2.45, 0.58, 5.9, 6.6, 6.34)
              if (rand() > 0.24) pine(b, 4.51 + rand() * 3.89)
              else b.rock(0xaaa49c, 0, 0.57, 0, 3.8, 2.9, 3.51)
            })
          }
        }
        if (!turningIn) {
          place(b, side(25.1 + rand() * 3), () => {
            const h = 5 + rand() * 6.2
            b.rock(0x7c7378, 0, -4, 0, 17, h * 2, 17)
            b.rock(0x91b540, 0, h - 4.9, 0, 12, 4, 12)
            b.local(0, h - 3.59, 0, 0, () => {
              pine(b, 5 + rand() * 3.2)
              if (k % 3) b.local(2.81, 0, 2.06, 0, () => pine(b, 4.4))
            })
          })
        }
      }
    }
    if (i % 3 === 2) b.finish(group)
  }
  b.finish(group)
}
