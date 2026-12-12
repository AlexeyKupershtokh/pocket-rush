import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  Material,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three'

export type Vec = Vector3
export const point = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
export const tau = Math.PI * 2

export function randomSeed(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}

// Reuse the same unit shapes when stamping scenery into static sectors. No
// per-prop nodes or materials are needed, even for the more detailed models.
const cube = new BoxGeometry()
const round = new CylinderGeometry(0.5, 0.5, 1, 16)
const cone = new CylinderGeometry(0, 0.5, 1, 10)
const globe = new SphereGeometry(0.5, 12, 8)
const rock = new DodecahedronGeometry(0.5)
const shades = new Map<number, Color>()
function tint(hex: number) {
  if (!shades.has(hex)) shades.set(hex, new Color(hex))
  return shades.get(hex)!
}
const matrix = new Matrix4(),
  normal = new Matrix3()
const q = new Quaternion(),
  euler = new Euler(),
  up = point(0, 1, 0)
const p = point(),
  n = point(),
  tmp = point()
const plainUV = [0, 0, 1, 0, 1, 1, 0, 1]

class Stream {
  positions: number[] = []
  normals: number[] = []
  uvs: number[] = []
  colors: number[] = []
  indices: number[] = []
  append(c: Color, u: number, v: number) {
    this.positions.push(p.x, p.y, p.z)
    this.normals.push(n.x, n.y, n.z)
    this.colors.push(c.r, c.g, c.b)
    this.uvs.push(u, v)
  }

  geometry() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
    g.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2))
    g.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    return g
  }
}

export const solidPaint = () => new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
export const lightPaint = () => new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })

export class Batch {
  private streams = new Map<Material, Stream>()
  private parent = new Matrix4()
  constructor(
    readonly solid: Material,
    readonly glow: Material,
  ) {}

  private stream(mat: Material) {
    let dst = this.streams.get(mat)
    if (!dst) this.streams.set(mat, (dst = new Stream()))
    return dst
  }

  finish(group: Group) {
    for (const [mat, data] of this.streams) {
      const mesh = new Mesh(data.geometry(), mat)
      mesh.castShadow = mat === this.solid
      mesh.receiveShadow = mat instanceof MeshLambertMaterial
      if (mat.transparent) mesh.renderOrder = 1
      group.add(mesh)
    }
    this.streams.clear()
  }

  local(x: number, y: number, z: number, yaw: number, make: () => void, roll = 0, pitch = 0) {
    const save = this.parent
    this.parent = new Matrix4()
      .makeRotationFromEuler(euler.set(pitch, yaw, roll, 'YXZ'))
      .setPosition(x, y, z)
      .premultiply(save)
    make()
    this.parent = save
  }

  stamp(
    shape: BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat = this.solid,
    rotation?: Quaternion,
  ) {
    const dst = this.stream(mat),
      base = dst.positions.length / 3,
      color = tint(c)
    matrix.compose(p.set(x, y, z), rotation ?? q.identity(), n.set(w, h, d)).premultiply(this.parent)
    normal.getNormalMatrix(matrix)
    const { position, normal: normals, uv } = shape.attributes
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(matrix)
      n.fromBufferAttribute(normals, i).applyNormalMatrix(normal)
      dst.append(color, uv.getX(i), uv.getY(i))
    }
    const idx = shape.index
    if (idx) {
      for (let i = 0; i < idx.count; i++) dst.indices.push(base + idx.getX(i))
    } else {
      for (let i = 0; i < position.count; i++) dst.indices.push(base + i)
    }
  }

  box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, mat = this.solid) {
    this.stamp(cube, c, x, y, z, w, h, d, mat)
  }

  drum(c: number, x: number, y: number, z: number, r: number, h: number, mat = this.solid) {
    this.stamp(round, c, x, y, z, r * 2, h, r * 2, mat)
  }

  cone(c: number, x: number, y: number, z: number, r: number, h: number) {
    this.stamp(cone, c, x, y, z, r * 2, h, r * 2)
  }

  sphere(c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.stamp(globe, c, x, y, z, w, h, d)
  }

  rock(c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.stamp(rock, c, x, y, z, w, h, d)
  }

  beam(c: number, a: Vec, b: Vec, w: number, d = w, mat = this.solid) {
    tmp.subVectors(b, a)
    const length = tmp.length()
    this.stamp(
      cube,
      c,
      (a.x + b.x) * 0.5,
      (a.y + b.y) * 0.5,
      (a.z + b.z) * 0.5,
      w,
      length,
      d,
      mat,
      q.setFromUnitVectors(up, tmp.normalize()),
    )
  }

  quad(c: number, a: Vec, b: Vec, d: Vec, e: Vec, mat = this.solid, uv = plainUV) {
    const dst = this.stream(mat),
      base = dst.positions.length / 3,
      color = tint(c)
    n.subVectors(b, a).cross(tmp.subVectors(e, a)).transformDirection(this.parent)
    let i = 0
    for (const v of [a, b, d, e]) {
      p.copy(v).applyMatrix4(this.parent)
      dst.append(color, uv[i++], uv[i++])
    }
    dst.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
}
