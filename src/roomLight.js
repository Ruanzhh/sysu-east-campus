import * as T from 'three'

// A small, world-locked light map follows the occupied floor. R = contact
// shadows, G = luminaires, B = daylight, A = diffuser footprint. No new
// shadow passes, no light per lamp and no update while looking around.
const resolution = 512,
  size = 64,
  scale = resolution / size
const field = new T.DataTexture(new Uint8Array(resolution * resolution * 4), resolution, resolution)
field.minFilter = field.magFilter = T.LinearFilter
field.needsUpdate = true
// Store projected sky openings and their occluders separately from diffuse light.
const shafts = new T.DataTexture(
  new Uint8Array(resolution * resolution * 2),
  resolution,
  resolution,
  T.RGFormat,
)
shafts.minFilter = shafts.magFilter = T.LinearFilter
shafts.needsUpdate = true
const floor = new T.Vector4()
const buckets = new Map()
const cell = (x, z) => Math.floor(x / 16) + Math.floor(z / 16) * 4096
export const roomUniforms = {
  uFloor: { value: floor },
  uRoomMap: { value: field },
  uSunPatch: { value: shafts },
}
export const glassPane = new T.BoxGeometry()
export const bookRun = new T.BoxGeometry()
export const slabBox = new T.BoxGeometry()
export const skylight = new T.CylinderGeometry(1, 1, 1, 48)

// Store transformed rectangular footprints, including the shared storeys of
// a dorm block. Keep coordinates in the original campus frame.
export function lightSource(x, y, z, w, h, d, a, level, room, mode) {
  if (level == null) return
  let power = 1,
    reach
  if (mode === 'chair') {
    y = level + 0.48
    h = 0.058
    reach = 0.265
    power = 0.39
    w *= 0.409
    d *= 0.393
  } else if (mode === 'sky') {
    w *= 2
    d *= 2
    reach = 2.7
    power = 0.64
  } else if (mode === 'glass') {
    reach = 7.7
    power = 0.52
  } else if (mode === 'lamp') {
    reach = 3.42
    power = w * d < 0.19 ? 0.71 : 0.784
  } else {
    // Fitted joinery, desks, chairs and partitions. Skip scattered small hardware.
    if (!room || Math.max(w, d) > 16 || Math.min(w, d) < 0.055 || y - level - h * 0.5 > 1.12) return
    if (h > 1.16 && y - level - h * 0.5 < 0.28) {
      reach = 0.78
      power = 0.53
    } else if (h > 0.13 && w * d > 0.12 && y - level < 0.92) {
      reach = 0.36
      power = 0.52
    } else if (h < 0.16 && w * d > 0.32 && y - level > 0.39 && y - level < 0.96) {
      reach = 0.54
      power = 0.35
    } else return
    mode = 'contact'
  }
  const key = cell(x, z)
  if (!buckets.has(key)) buckets.set(key, [])
  buckets.get(key).push({
    x,
    z,
    y: y - level,
    h,
    w: w / 2,
    d: d / 2,
    c: Math.cos(a),
    s: Math.sin(a),
    mode,
    power,
    reach,
    levels: Array.isArray(room) ? room : [level],
  })
}
function clamp(x) {
  return Math.max(0, Math.min(1, x))
}
function stamp({ x, z, y, h, w, d, c, s, mode, power, reach }) {
  const dx = x - floor.x + size * 0.5,
    dz = z - floor.z + size * 0.5
  const reachBox = mode === 'contact' || mode === 'chair' ? Math.max(reach, y * 1.2 + 0.21) : reach
  const rx = Math.abs(c) * w + Math.abs(s) * d + reachBox
  const rz = Math.abs(s) * w + Math.abs(c) * d + reachBox
  const L = Math.max(0, Math.floor((dx - rx) * scale)),
    R = Math.min(resolution, Math.ceil((dx + rx) * scale))
  const A = Math.max(0, Math.floor((dz - rz) * scale)),
    B = Math.min(resolution, Math.ceil((dz + rz) * scale))
  const data = field.image.data
  const channel = mode === 'contact' || mode === 'chair' ? 0 : mode === 'lamp' ? 1 : 2
  const r2 = 1 / (reach * reach)
  const sx = 72 / 70,
    sz = 38 / 70
  // Project a rectangular opening along the same sun vector as the campus.
  const tx = sx * c - sz * s,
    tz = sx * s + sz * c
  const side = d > w,
    slope = side ? tx : tz
  const half = Math.max(w, d),
    pitch = (2 * half) / Math.max(1, Math.round((2 * half) / 1.18))
  const light = shafts.image.data
  for (let j = A; j < B; j++) {
    const b = (j + 0.5) / scale - dz
    for (let i = L; i < R; i++) {
      const a = (i + 0.5) / scale - dx
      const px = a * c - b * s,
        pz = a * s + b * c
      const lum = (j * resolution + i) * 2
      if (mode === 'glass' && Math.abs(slope) > 0.16) {
        const at = (side ? px : pz) / slope
        const along = side ? pz - at * tz : px - at * tx
        const edge = Math.min(half - Math.abs(along), h * 0.5 - Math.abs(at - y))
        if (edge > 0) {
          const off = (along + half) % pitch
          const bars = clamp(Math.min(off, pitch - off, Math.abs(at - y - 0.24 * h)) / 0.146)
          light[lum] = Math.max(light[lum], 219 * clamp(edge / 0.29) * (0.24 + 0.76 * bars))
        }
      } else if (channel === 0 && h < 0.17) {
        const shade = Math.min(w - Math.abs(px - tx * y), d - Math.abs(pz - tz * y))
        light[lum + 1] = Math.max(light[lum + 1], 213 * clamp(1 + shade / 0.178))
      } else if (mode === 'sky') {
        const x = a - sx * y * 0.55,
          z = b - sz * y * 0.55
        const r = Math.hypot(x, z)
        const edge = Math.min(w - r, w - Math.hypot(a, b))
        const spoke = Math.abs(Math.sin(12 * Math.atan2(z, x))) * r
        const ring = Math.abs(r / 2.64 - Math.round(r / 2.64))
        light[lum] = clamp(0.5 + edge * 0.38) * clamp(0.27 + spoke * 0.43) * clamp(0.29 + ring * 4) * 137
      }
      const u = Math.max(0, Math.abs(px) - w)
      const v = Math.max(0, Math.abs(pz) - d)
      const dist2 = u * u + v * v
      const t = 1 - dist2 * r2
      if (t <= 0) continue
      const idx = (j * resolution + i) * 4
      const k = power * t * t * t
      if (channel === 1) {
        data[idx + 3] = Math.max(data[idx + 3], 255 * Math.max(0, 1 - dist2 * 7) ** 3)
        data[idx + 1] += Math.trunc(k * (255 - data[idx + 1]))
      } else {
        data[idx + channel] = Math.max(data[idx + channel], 255 * k)
      }
    }
  }
}
export function lightFloor(x, y, z, height) {
  if (!height) {
    floor.w = 0
    return
  }
  const X = 8 * Math.round(x / 8),
    Z = 8 * Math.round(z / 8)
  if (floor.w === height && floor.x === X && floor.z === Z && Math.abs(floor.y - y) < 0.26) return
  floor.set(X, y, Z, height)
  field.image.data.fill(0)
  shafts.image.data.fill(0)
  for (let i = -4; i <= 4; i++)
    for (let j = -4; j <= 4; j++) {
      const entries = buckets.get(cell(X + i * 16, Z + j * 16))
      if (!entries) continue
      for (const item of entries) {
        if (item.levels.some((v) => Math.abs(v - y) < 0.38)) stamp(item)
      }
    }
  field.needsUpdate = shafts.needsUpdate = true
}

// This low, diffuse fill also reaches animated characters, which are not
// part of the static batches. Dominant light is tied to the building.
export function illuminate(roomLight, storey, x, y, z, night) {
  const height = night || !storey ? 0 : storey.height
  lightFloor(x, storey?.y ?? y, z, height)
  roomLight.intensity = height ? 0.78 : 0
  roomLight.position.set(x, y + Math.min(2.61, height - 0.65), z)
}
