import { CanvasTexture, SRGBColorSpace } from 'three'

// Paint at startup to keep the floating item legible at many resolutions.
function decal(draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  draw(ctx)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function radial(inner = 0) {
  return decal(ctx => {
    const grad = ctx.createRadialGradient(128, 128, inner * 127, 128, 128, 128)
    grad.addColorStop(0, '#fff')
    grad.addColorStop(.55, '#ffffff58')
    grad.addColorStop(1, '#ffffff00')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 256, 256)
  })
}

export function headlamp() {
  return decal(ctx => {
    // Two overlapping beams, with more penumbra as they spread out.
    const image = ctx.createImageData(256, 256)
    for (let y = 0; y < 256; y++) {
      const falloff = Math.pow(y / 256, 1.7)
      const w = 9 + (256 - y) * .414
      for (let x = 0; x < 256; x++) {
        const left = Math.exp(-1.85 * ((x - 110) / w) ** 2)
        const right = Math.exp(-1.85 * ((x - 146) / w) ** 2)
        const i = (y * 256 + x) * 4
        image.data[i] = 164 + 83 * falloff
        image.data[i + 1] = 213 + 39 * falloff
        image.data[i + 2] = 255
        image.data[i + 3] = 212 * falloff * (left + right) * Math.min(1, (255 - y) / 8)
      }
    }
    ctx.putImageData(image, 0, 0)
  })
}

export function mysteryBox() {
  return decal(ctx => {
    const grad = ctx.createLinearGradient(0, 0, 108, 252)
    grad.addColorStop(0, '#30ffff')
    grad.addColorStop(.29, '#009fff')
    grad.addColorStop(1, '#3241e9')
    ctx.fillStyle = '#d8ffff'
    ctx.fillRect(0, 0, 256, 256)
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.roundRect(10, 10, 236, 236, 33)
    ctx.fill()
    ctx.lineWidth = 34
    ctx.lineCap = 'round'
    for (const c of ['#05258a', '#fff']) {
      ctx.translate(0, c === '#fff' ? -10 : 10)
      ctx.strokeStyle = ctx.fillStyle = c
      ctx.beginPath()
      ctx.moveTo(81, 91)
      ctx.bezierCurveTo(89, 39, 179, 36, 179, 89)
      ctx.bezierCurveTo(179, 127, 128, 116, 128, 150)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(128, 202, 19, 0, Math.PI * 2)
      ctx.fill()
    }
  })
}

export function boostPad() {
  return decal(ctx => {
    const grad = ctx.createLinearGradient(0, 0, 0, 256)
    grad.addColorStop(0, '#ffe532')
    grad.addColorStop(.42, '#ff9623')
    grad.addColorStop(1, '#ff4614')
    ctx.fillStyle = '#1b2635'
    ctx.beginPath()
    ctx.roundRect(1, 1, 254, 254, 19)
    ctx.fill()
    ctx.fillStyle = grad
    ctx.fillRect(20, 6, 216, 244)
    ctx.strokeStyle = '#fffde1'
    ctx.lineWidth = 25
    for (const y of [36, 104, 172]) {
      ctx.beginPath()
      ctx.moveTo(41, y + 42)
      ctx.lineTo(128, y)
      ctx.lineTo(215, y + 42)
      ctx.stroke()
    }
    ctx.fillStyle = '#fff388'
    for (const x of [6, 242]) {
      for (let y = 16; y < 234; y += 38) ctx.fillRect(x, y, 8, 24)
    }
  })
}

export function puddle(slime: boolean) {
  return decal(ctx => {
    function drop(x: number, y: number, r: number) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    const grad = ctx.createLinearGradient(55, 42, 170, 212)
    grad.addColorStop(0, slime ? '#dfff42' : '#212430')
    grad.addColorStop(.4, slime ? '#84f922' : '#070c16')
    grad.addColorStop(.7, slime ? '#44c322' : '#242035')
    grad.addColorStop(1, slime ? '#70ec4d' : '#070e18')
    ctx.fillStyle = grad
    drop(128, 128, 80)
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5
      drop(128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70, 35 + 17 * Math.sin(i * 2))
      drop(128 + Math.sin(a) * 119, 128 + Math.cos(a) * 119, 4 + i % 4)
    }
    ctx.lineWidth = 9
    ctx.lineCap = 'round'
    for (const [x, y, r, color] of [
      [99, 122, 59, slime ? '#ffffdc' : '#85b3d9'],
      [145, 128, 53, slime ? '#b5ff75' : '#73549d'],
    ] as const) {
      ctx.strokeStyle = color
      ctx.beginPath()
      ctx.arc(x, y, r, r === 59 ? 3.36 : .52, r === 59 ? 4.54 : 1.65)
      ctx.stroke()
    }
  })
}
