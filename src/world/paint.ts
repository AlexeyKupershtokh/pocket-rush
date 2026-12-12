import {
  AdditiveBlending,
  CanvasTexture,
  ClampToEdgeWrapping,
  DoubleSide,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Mesh,
  RepeatWrapping,
  SRGBColorSpace,
  Group,
  type Texture,
} from 'three'
import type { Track } from '../types'
import { randomSeed, tau } from './geometry'

type Canvas = CanvasRenderingContext2D
function paint(w: number, h: number, draw: (ctx: Canvas) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.anisotropy = 4
  return tex
}

function grain(ctx: Canvas, strength: number) {
  const rng = randomSeed(6377)
  const data = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
  for (let i = 0; i < data.data.length; i += 4) {
    const n = (rng() - 0.5) * strength
    for (let j = i; j < i + 3; j++) data.data[j] += n
  }
  ctx.putImageData(data, 0, 0)
}

export function asphalt(id: number) {
  const night = id === 2
  const map = paint(768, 1536, (ctx) => {
    const rng = randomSeed(395)
    ctx.fillStyle = ['#4d4a53', '#565462', '#393867', '#565e6d'][id]
    ctx.fillRect(0, 0, 768, 1536)
    // Tarmac gets mottled aggregate, rubber streaks and a shaded gutter.
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = rng() > 0.5 ? '#0c133108' : '#ffedd709'
      ctx.fillRect(768 * rng(), 1536 * rng(), rng() * 9, rng() * 90)
    }
    for (let i = 0; i < 16; i++) {
      const x = 120 + 500 * rng(),
        y = rng() * 1400,
        dx = rng() * 70 - 35
      ctx.strokeStyle = '#11152d24'
      ctx.lineWidth = rng() * 6 + 2
      for (const j of [-35, 35]) {
        ctx.beginPath()
        ctx.moveTo(x + j, y)
        ctx.quadraticCurveTo(x + j + dx, y + 70, x + j + dx * 3, Math.min(y + 175, 1530))
        ctx.stroke()
      }
    }
    const edge = ctx.createLinearGradient(0, 0, 768, 0)
    edge.addColorStop(0, '#080c25aa')
    edge.addColorStop(0.14, '#0e122500')
    edge.addColorStop(0.86, '#0e122500')
    edge.addColorStop(1, '#080c25aa')
    ctx.fillStyle = edge
    ctx.fillRect(0, 0, 768, 1536)
    ctx.fillStyle = night ? '#96bfff' : '#f2eee4'
    ctx.fillRect(46, 0, 8, 1536)
    ctx.fillRect(714, 0, 8, 1536)
    ctx.fillStyle = night ? '#88a3dd' : '#fff3d3a6'
    for (let y = 0; y < 1536; y += 384) ctx.fillRect(379, y + 128, 10, 128)
    grain(ctx, night ? 12 : 22)
  })
  return new MeshLambertMaterial({ vertexColors: true, map })
}

function wood() {
  return paint(1024, 1024, (ctx) => {
    const rng = randomSeed(61)
    for (let j = 0; j < 6; j++) {
      ctx.save()
      ctx.translate(0, (j * 1024) / 6)
      const h = 1024 / 6
      ctx.fillStyle = ['#eab16f', '#e99d5c', '#e4a060', '#f1b269'][j % 4]
      ctx.fillRect(0, 0, 1024, h + 1)
      ctx.beginPath()
      ctx.rect(0, 0, 1024, h)
      ctx.clip()
      for (let k = 0; k < 110; k++) {
        const y = rng() * h,
          x = rng() * 1100 - 250,
          w = 60 + rng() * 550
        ctx.strokeStyle = rng() > 0.5 ? '#a24e2226' : '#ffe6b635'
        ctx.lineWidth = rng() * 2.2 + 0.4
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.bezierCurveTo(x + w * 0.4, y + rng() * 10, x + w * 0.52, y - 6, x + w, y + rng() * 4)
        ctx.stroke()
      }
      ctx.fillStyle = '#784427'
      ctx.fillRect(0, 0, 1024, 3)
      ctx.fillStyle = '#fff0bb99'
      ctx.fillRect(0, 3, 1024, 2)
      const x = rng() * 980
      ctx.fillStyle = '#8b5636'
      ctx.fillRect(x, 0, 2, h)
      for (const offset of [-13, 13]) {
        for (const y of [19, h - 19]) {
          ctx.fillStyle = '#674a40'
          ctx.beginPath()
          ctx.arc(x + offset, y, 5, 0, tau)
          ctx.fill()
          ctx.fillStyle = '#b8a689'
          ctx.fillRect(x + offset - 3, y - 1, 6, 2)
        }
      }
      ctx.restore()
    }
    grain(ctx, 10)
  })
}

function sea(ctx: Canvas) {
  const rng = randomSeed(26)
  ctx.fillStyle = '#33b7cc'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = rng() > 0.55 ? '#9aeff47a' : '#1377ae30'
    ctx.fillRect(rng() * 512, rng() * 512, 3 + rng() * 22, rng() * 3 + 1)
  }
}

function beach(track: Track, x: number, z: number, length: number) {
  const rng = randomSeed(315)
  // Layering whole route silhouettes keeps the shoreline seamless on
  // hairpins, where independent strips would intersect and flicker.
  const path = new Path2D()
  for (let s = 0; s < track.length; s += 1.2) {
    const { pos } = track.at(s, Math.sin(s / 16) * 1.6 + Math.sin(s / 7) * 1.25)
    path.lineTo(pos.x - x + length / 2, pos.z - z + length / 2)
  }
  path.closePath()
  return paint(2048, 2048, (ctx) => {
    ctx.fillStyle = '#16aacc'
    ctx.fillRect(0, 0, 2048, 2048)
    ctx.save()
    ctx.scale(2048 / length, 2048 / length)
    ctx.lineJoin = 'round'
    const shore: [number, string][] = [
      [53, '#19bcd5'],
      [46, '#36d3dc'],
      [43, '#5ee3e5'],
      [40, '#91f3ea'],
      [39, '#fffde5'],
      [37.5, '#ecc181'],
      [35, '#fcd797'],
      [31, '#ffe5ab'],
    ]
    for (const [w, c] of shore) {
      ctx.lineWidth = w
      ctx.strokeStyle = c
      ctx.stroke(path)
    }
    ctx.restore()
    for (let i = 0; i < 8200; i++) {
      ctx.fillStyle = rng() > 0.6 ? '#ffffdd64' : '#8c63671f'
      ctx.fillRect(rng() * 2048, rng() * 2048, 1 + rng() * 9, rng() * 1.7 + 0.8)
    }
    grain(ctx, 9)
  })
}

function pavement() {
  return paint(512, 512, (ctx) => {
    const rng = randomSeed(632)
    ctx.fillStyle = '#141b35'
    ctx.fillRect(0, 0, 512, 512)
    for (let x = 0; x < 512; x += 64) {
      for (let y = 0; y < 512; y += 64) {
        ctx.fillStyle = rng() < 0.75 ? '#414366' : '#383e63'
        ctx.fillRect(x, y, 62, 62)
        ctx.fillStyle = '#5e648d'
        ctx.fillRect(x, y, 62, 2)
      }
    }
    grain(ctx, 10)
  })
}

export function floor(group: Group, track: Track) {
  const id = track.id
  let x0 = 0,
    x1 = 0,
    z0 = 0,
    z1 = 0
  for (let i = 0; i < track.length; i += 7) {
    const { x, z } = track.at(i).pos
    x0 = Math.min(x, x0)
    x1 = Math.max(x, x1)
    z0 = Math.min(z, z0)
    z1 = Math.max(z, z1)
  }
  const length = Math.max(x1 - x0, z1 - z0) + 270
  const x = (x0 + x1) / 2,
    z = (z0 + z1) / 2
  let map: Texture
  if (id === 1) map = beach(track, x, z, length)
  else {
    map = id === 0 ? wood() : id === 2 ? pavement() : paint(512, 512, sea)
    const repeats = length / [42, 1, 18, 40][id]
    map.repeat.set(repeats, repeats)
  }
  const mat = new MeshLambertMaterial({ map })
  const mesh = new Mesh(new PlaneGeometry(length, length), mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(x, id === 3 ? -6 : -0.23, z)
  mesh.receiveShadow = true
  group.add(mesh)
}

export function glowPaint() {
  const map = paint(8, 128, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 128)
    gradient.addColorStop(0, '#ffffffcd')
    gradient.addColorStop(0.12, '#ffffff68')
    gradient.addColorStop(0.55, '#ffffff20')
    gradient.addColorStop(1, '#ffffff00')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 8, 128)
  })
  map.wrapT = ClampToEdgeWrapping
  return new MeshBasicMaterial({
    map,
    vertexColors: true,
    transparent: true,
    side: DoubleSide,
    blending: AdditiveBlending,
    depthWrite: false,
  })
}

export function windowsPaint() {
  const map = paint(512, 512, (ctx) => {
    const rng = randomSeed(316)
    ctx.fillStyle = '#1b1b42'
    ctx.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 32) {
        ctx.fillStyle = rng() < 0.63 ? '#434576' : rng() < 0.75 ? '#88d7ff' : '#ffebb5'
        ctx.fillRect(x + 3, y + 22, 26, 38)
      }
    }
  })
  return new MeshBasicMaterial({ map, vertexColors: true })
}
