import * as T from 'three'
import { finish as m, randomStream } from './light.js'
import { pi, sides, local, metal, rail, ink, oak, amber, book, blade } from './fittings.js'
import { levels } from './plan.js'

// Worn tread, irregular edges and gaps where the sole didn't touch. The
// five trails are separate from any campus or old chapter decals.
export function prints(scene) {
  const tile = document.createElement('canvas')
  tile.width = 128
  tile.height = 256
  const c = tile.getContext('2d'),
    rand = randomStream(917)
  c.fillStyle = '#101213'
  c.beginPath()
  c.ellipse(64, 77, 47, 69, 0.22, 0, pi * 2)
  c.fill()
  c.beginPath()
  c.ellipse(60, 198, 38, 46, -0.1, 0, pi * 2)
  c.fill()
  c.globalCompositeOperation = 'destination-out'
  for (let k = 0; k < 22; k++) {
    c.beginPath()
    c.moveTo(6, k * 12)
    c.lineTo(65, k * 12 + 14)
    c.lineTo(120, k * 12)
    c.lineWidth = 5
    c.stroke()
  }
  for (let k = 0; k < 6100; k++) c.fillRect(rand() * 128, rand() * 256, rand() * 2 + 1, rand() * 4)
  c.globalCompositeOperation = 'source-over'
  for (let k = 0; k < 86; k++) c.fillRect(rand() * 128, rand() * 256, rand() * 3, rand() * 5)
  const map = new T.CanvasTexture(tile)
  map.colorSpace = T.SRGBColorSpace
  const paths = [
    [0, 1.13, 13.94, -0.081, 17],
    [1, -0.17, -24.63, 0.095, 18],
    [2, 3.81, -15.89, -0.486, 9],
    [3, 16.546, -8.631, 0.008, 12],
    [4, -28.43, -1.92, 0.417, 10],
  ]
  const stamps = new T.InstancedMesh(
    new T.PlaneGeometry(0.184, 0.362),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      opacity: 0.53,
    }),
    paths.reduce((sum, row) => sum + row[4], 0),
  )
  let n = 0
  const blank = new T.Object3D()
  for (const [floor, x, z, a, count] of paths) {
    for (let j = 0; j < count; j++) {
      const step = 0.7 * j
      const dx = Math.sin(a) * step + 0.103 * (j % 2 ? 1 : -1) + 0.052 * rand()
      const dz = Math.cos(a) * step
      blank.position.set(x + dx, levels[floor] + 0.033, z + (floor === 0 ? -dz : dz))
      blank.rotation.set(
        -pi / 2,
        (floor === 0 ? 0 : pi) + (floor === 0 ? -a : a) + rand() * 0.18 - 0.09,
        0,
        'YXZ',
      )
      blank.updateMatrix()
      stamps.setMatrixAt(n++, blank.matrix)
    }
  }
  scene.add(stamps)
}

function speaker(f, x, z, a) {
  const b = local(f, x, z, a)
  b.box(0x4d514a, 0, 3.138, 0, 0.48, 0.649, 0.36, 0.0, 0, 0.16)
  for (let j = 0; j < 13; j++)
    b.box(0x111816, 0, 2.941 + j * 0.034, 0.155 + j * 0.0055, 0.385, 0.02, 0.066)
  b.box(0x333e3c, 0, 3.672, -0.092, 0.037, 0.608, 0.055)
  b.box(0xe84a32, -0.151, 2.896, 0.171, 0.031, 0.019, 0.021, 0, m.lit)
  const [u, v] = b.pos(-0.157, 0.24)
  f.halo(u, 2.9, v, 0.53, 0xff4939, 0.59)
}
function camera(f, x, z, a) {
  const b = local(f, x, z, a)
  b.cyl(metal, 0, f.h - 0.354, 0, 0.035, 0.263)
  b.cyl(ink, 0, f.h - 0.513, 0, 0.138, 0.082)
  b.box(porcelain, 0, f.h - 0.679, 0.085, 0.231, 0.223, 0.446, 0, m.steel, 0.233)
  b.box(ink, 0, f.h - 0.745, 0.303, 0.201, 0.17, 0.07, 0, m.steel, 0.233)
  b.box(0xf54722, 0.069, f.h - 0.717, 0.351, 0.022, 0.022, 0.025, 0, m.lit)
}
const porcelain = 0xbebfb5

function notice(f, x, z, a = 0) {
  const b = local(f, x, z, a)
  b.hit(0, 0, 3.896, 0.567, 0, true)
  b.box(oak, 0, 1.716, 0, 3.894, 1.924, 0.133, 0, m.oak)
  b.box(0x213e3a, 0, 1.716, 0.071, 3.768, 1.801, 0.023)
  for (const j of sides) b.box(metal, j * 1.56, 0.419, 0, 0.076, 0.836, 0.54)
  const cards = [
    '借阅须知|闭馆前请带走个人物品/请勿大声喧哗/书刊阅毕请放回指定处/雨具请放在门外',
    '预约通知|预约须知/到场刷卡/按时离开/离开时请关闭门窗',
    '失物招领|学生卡 一张/黑色折叠伞 一把/浅灰色书包 一个/黑色笔记本 一本',
    '学术交流|研讨室使用指引/请提前预约/如有变更另行通知/地点  311',
  ]
  for (let k = 0; k < 4; k++) {
    const u = (k - 1.5) * 0.845
    b.panel(
      u,
      1.669 + (k % 2) * 0.095,
      0.093,
      0.721,
      1.049,
      0,
      'card|' + cards[k] + (k === 2 ? '|未认领' : ''),
    )
    b.box(0xa43929, u, 2.158 + (k % 2) * 0.095, 0.103, 0.054, 0.052, 0.03)
  }
  b.panel(0, 2.43, 0.095, 1.307, 0.239, 0, 'jade|公 告 栏')
  f.light(x, z, 3.247, amber, 0.22)
}
function lostBag(f, x, z, a) {
  const b = local(f, x, z, a)
  b.hit(0, 0, 0.446, 0.343, 0, false, 0.59)
  b.box(0x303733, 0, 0.244, 0, 0.423, 0.477, 0.217, 0, m.carpet, -0.107)
  b.box(0x353f42, 0, 0.201, 0.127, 0.363, 0.259, 0.097, 0, m.carpet, -0.074)
  b.box(0xab9878, 0, 0.322, 0.174, 0.341, 0.019, 0.017)
  b.box(0x7f3525, -0.074, 0.212, 0.181, 0.127, 0.067, 0.017)
  for (const s of sides) {
    b.box(ink, s * 0.064, 0.503, -0.067, 0.017, 0.084, 0.018)
    b.box(ink, s * 0.101, 0.23, -0.148, 0.046, 0.443, 0.077)
  }
  b.box(ink, 0, 0.539, -0.071, 0.147, 0.016, 0.02)
}
function waterSign(f, x, z, a) {
  const b = local(f, x, z, a)
  for (const s of sides) {
    b.box(0xd89d2c, 0, 0.344, s * 0.092, 0.41, 0.719, 0.046, 0, 0, -s * 0.256)
    b.panel(0, 0.376, s * 0.112, 0.336, 0.458, s === 1 ? 0 : pi, 'call|!|小心地滑', -0.256)
  }
  b.box(ink, 0, 0.689, 0, 0.372, 0.036, 0.026)
  b.hit(0, 0, 0.427, 0.393)
}
function deskLamp(f, x, z, a) {
  const b = local(f, x, z, a)
  b.cyl(metal, 0, 0.847, 0, 0.121, 0.068)
  b.box(ink, 0, 1.015, 0, 0.034, 0.337, 0.03)
  b.box(metal, 0, 1.296, 0.1, 0.03, 0.313, 0.029, 0, 0, 0.779)
  b.box(0x17493b, 0, 1.395, 0.24, 0.285, 0.132, 0.235)
  b.box(0xffe1a1, 0, 1.318, 0.24, 0.26, 0.027, 0.198, 0, m.lit)
  f.light(x, z, 2.067, amber, 0.56)
}
function rope(f, x, z, a) {
  const b = local(f, x, z, a)
  for (const s of sides) {
    b.cyl(ink, s * 1.289, 0.047, 0, 0.188, 0.092, m.steel)
    b.cyl(rail, s * 1.289, 0.511, 0, 0.033, 0.999, m.steel)
    b.cyl(bronze, s * 1.289, 0.966, 0, 0.074, 0.137, m.steel)
  }
  b.box(0x8d2824, 0, 0.927, 0, 2.562, 0.122, 0.016)
  b.hit(0, 0, 2.869, 0.154, 0, false, 0.21)
}
const bronze = 0xae915e

export function traces(f) {
  if (f.i === 0) {
    speaker(f, -3.298, -14.216, 0)
    speaker(f, 3.298, -14.216, 0)
    rope(f, -9.72, -13.682, 0.06)
    rope(f, 9.72, -13.682, -0.06)
    camera(f, -2.365, 22.176, pi)
    notice(f, 14.12, -19.648, -0.683)
    lostBag(f, -3.273, -15.877, 0.389)
    waterSign(f, 4.76, 18.306, 0.43)
    f.mark(0, 21.76, '南门')
    for (let j = 0; j < 5; j++) {
      const x = 2.638 + f.dice() * 1.45,
        z = 0.367 - j * 0.598
      f.panel(x, 0.034, z, 0.235, 0.317, j * 1.73, 'card|入馆登记| / / / / / |归还', -pi / 2)
    }
  }
  if (f.i === 1) {
    speaker(f, -5.23, -23.61, 0)
    speaker(f, 5.23, -23.61, 0)
    for (const s of sides) {
      camera(f, s * 10.01, -21.93, -s * 0.592)
      blade(f, s * 10.327, -8.463, 2.95, 2.947, '1F   下行弧梯', 'ATRIUM', pi - s * 0.38, true)
    }
    notice(f, 14.36, -22.706, -0.414)
    lostBag(f, -26.943, -12.843, 0.65)
    deskLamp(f, -27.762, -11.3, -0.65)
    waterSign(f, -2.562, -18.138, -0.3)
    // Umbrella rack at the entrance. One of the umbrellas is still wet.
    f.hit(4.479, -25.638, 1.466, 0.621)
    f.box(ink, 4.479, 0.309, -25.638, 1.458, 0.619, 0.62)
    for (let j = 0; j < 7; j++) {
      const x = 3.86 + j * 0.207
      f.cyl(j === 3 ? 0x802e27 : 0x324045, x, 0.658, -25.63, 0.073, 0.519)
      f.cyl(rail, x, 0.991, -25.63, 0.017, 0.311)
      f.box(oak, x + 0.043, 1.111, -25.63, 0.115, 0.039, 0.053)
    }
  }
  if (f.i === 2) {
    notice(f, -2.334, 19.411, pi)
    camera(f, 10.81, -15.49, 0.142)
    lostBag(f, -9.431, -14.827, -0.341)
    f.light(4.36, -24.833, 2.071, blueGlow, 0.55)
  }
  if (f.i === 3) {
    camera(f, -11.846, -15.861, -0.662)
    lostBag(f, 19.421, 3.823, 1.27)
    for (let j = 0; j < 8; j++) {
      const x = 15.864 + f.dice() * 0.86,
        z = -7.31 + j * 0.375
      book(f, x, 0.006, z, 3.1 * f.dice(), '教 育 学', j % 3 === 1)
    }
    f.light(16.574, -0.046, 2.712, blueGlow, 0.38)
    // An old fluorescent fixture hangs by a cable just beyond the aisle.
    f.rod(metal, [18.13, 4.341, 2.153], [18.13, 3.331, 2.153], 0.019)
    f.rod(metal, [20.379, 4.341, 2.153], [20.379, 2.918, 2.153], 0.016)
    f.box(metal, 19.234, 3.114, 2.153, 2.672, 0.141, 0.363, 0, m.steel, 0, -0.18)
    f.box(0xeeb169, 19.233, 3.031, 2.153, 2.518, 0.044, 0.073, 0, m.lit, 0, -0.18)
  }
  if (f.i === 4) {
    deskLamp(f, -7.714, 16.411, 0.214)
    notice(f, 8.729, 20.56, pi)
    lostBag(f, -26.981, 5.529, 1.38)
  }
}
const blueGlow = 0x88cadd
