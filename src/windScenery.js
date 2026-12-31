import { harbour } from './windHarbour.js'
import { T, paintedTexture } from './engine.js'
import { crown, leaves, palmLeaves, palmStem, frond, trunk } from './canopy.js'
import { deck, offset } from './skyTrack.js'
import { windX as X, windZ as Z, windU as U, windV as V } from './windCircuit.js'
import { windTerrain } from './windTerrain.js'
import { windKit } from './windKit.js'
import { windWater, summerSky } from './windWater.js'
import { landmarks } from './windLandmarks.js'
import { cliffs } from './windCliffs.js'

const { PI, sin, cos, abs } = Math

function vegetation(kit, land) {
  const { part, beam, solid, random, rock } = kit
  const foliage = new T.IcosahedronGeometry(1, 1)
  const vertices = foliage.attributes.position
  const tones = []
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i)
    const q = sin(x * 13 + y * 5 + z * 7)
    const t = 0.87 + 0.08 * q
    vertices.setXYZ(i, x * t, y * t, z * t)
    const light = 0.84 + y * 0.44 + q * 0.11
    tones.push(light, light, light * 0.9)
  }
  foliage.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  const green = new T.MeshLambertMaterial({ vertexColors: true })
  const palette = [0x65aa32, 0x8fc335, 0x399344, 0x609f26, 0x448e44]
  const pick = (a) => a[Math.floor(random() * a.length)]
  function leaf(x, y, z, size, tint) {
    part(foliage, x, y, z, size, size * 0.82, size, tint, random() * 6, 0, random() * 0.42, green, 460)
    part(crown, x, y + 0.06 * size, z, size, size, size, 0xb9ec69, random() * 6, 0, 0.08, leaves, 226)
  }
  function bush(x, y, z, size, tint = 0xff5929) {
    leaf(x, y + size * 0.6, z, size, pick(palette))
    const a = random() * PI
    for (let i = 0; i < 7; i++) {
      const t = a + i * 2.4,
        s = size * (0.11 + random() * 0.18)
      part(
        rock,
        x + size * cos(t) * 0.87,
        y + size * (0.93 + random() * 0.33),
        z + size * sin(t) * 0.87,
        s,
        s * 0.72,
        s,
        i % 3 ? tint : 0xffc934,
        t,
        t,
        0,
        solid,
        152,
      )
    }
  }
  function tree(x, y, z, h) {
    const r = h * 0.27
    part(
      trunk,
      x,
      y + h * 0.325,
      z,
      h * 0.041,
      h * 0.79,
      h * 0.041,
      0x87553b,
      random() * PI,
      0,
      0.025,
      solid,
      435,
    )
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4 + h,
        t = i === 3 ? 0.11 : 0.79,
        dx = cos(a) * r * t,
        dz = sin(a) * r * t
      if (i < 3) beam([x, y + h * 0.39, z], [x + dx, y + h * 0.709, z + dz], h * 0.048, 0x744832)
      leaf(
        x + dx,
        y + h * (i === 3 ? 0.852 : 0.64 + random() * 0.1),
        z + dz,
        r * (0.86 + random() * 0.27),
        pick(palette),
      )
    }
  }
  function palm(x, y, z, h) {
    part(palmStem, x, y + h * 0.46, z, 0.284, h * 1.12, 0.284, 0x9b6645, h, 0, 0.012, solid, 530)
    for (let j = 0; j < 14; j++) {
      const angle = j * 2.3999,
        top = j % 3 === 1,
        r = h * (top ? 0.283 : 0.396)
      part(
        frond,
        x,
        y + h,
        z,
        r * 0.53,
        r,
        r,
        j % 2 ? 0x67ad29 : 0x92be3f,
        angle,
        top ? -0.61 : 0.13 + random() * 0.32,
        0,
        palmLeaves,
        445,
      )
    }
  }
  function scatter() {
    for (let i = 0; i < 2050; i++) {
      const u = random() * 1091,
        v = random() * 712,
        x = X(u),
        z = Z(v),
        y = land.at(x, z),
        dist = land.near(x, z)
      if (
        y < 1.22 ||
        dist < 4.4 ||
        (u > 643 && u < 888 && v > 169 && v < 275) ||
        (u > 827 && u < 917 && v > 444 && v < 558)
      )
        continue
      const cliff =
        abs(land.at(x + 4, z) - land.at(x - 4, z)) + abs(land.at(x, z + 4) - land.at(x, z - 4))
      if (cliff > 7.5) continue
      if (dist < 9.6 || random() < (u < 430 && v < 270 ? 0.79 : 0.52)) {
        bush(x, y - 0.27, z, 0.68 + random() * 1.37, pick([0xff5326, 0xff6a26, 0xffcb47, 0xffedcf]))
      } else if (random() < 0.75) tree(x, y - 0.49, z, 6.1 + random() * 6.94)
    }
  }
  return { palm, tree, bush, leaf, scatter }
}

export function windScenery(root, race, loaded) {
  let seed = 946613
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const sky = summerSky(loaded)
  const land = windTerrain(root, race.routes, random)
  const kit = windKit(root, random)
  const water = windWater(root, land, random)
  const plants = vegetation(kit, land)
  const spin = landmarks(kit, land, water, race.routes, plants)
  cliffs(kit, land, water, plants, race.routes)
  plants.scatter()
  const sail = harbour(kit, plants)
  meadow(kit, land, plants, race.routes)
  kit.finish()
  return {
    sky,
    update(t, x, z, scaled) {
      kit.cull(x, z)
      spin(t)
      sail(t)
      water.tick(t, scaled)
    },
  }
}

// Painted clusters give the tiny wildflowers a silhouette at driving height
// without one draw call per petal. The solid crowns remain at a distance.
function blooms() {
  const map = paintedTexture(256, 256, (g) => {
    for (let j = 0; j < 19; j++) {
      const x = 128 + Math.sin(2.4 * j) * Math.sqrt(j) * 23,
        y = 128 + Math.cos(2.4 * j) * Math.sqrt(j) * 23,
        r = 8 + 3 * Math.cos(j)
      for (let i = 0; i < 5; i++) {
        const a = (2 * PI * i) / 5 + j * 0.86
        g.fillStyle = i % 2 ? '#fff3c8' : '#fff'
        g.beginPath()
        g.ellipse(x + cos(a) * r, y + sin(a) * r, r, 0.67 * r, a, 0, 2 * PI)
        g.fill()
      }
      g.fillStyle = '#fff690'
      g.beginPath()
      g.arc(x, y, r * 0.44, 0, 2 * PI)
      g.fill()
    }
  })
  return new T.MeshLambertMaterial({ side: T.DoubleSide, map, alphaTest: 0.36, emissive: 0x361910 })
}

function meadow(kit, land, plants, routes) {
  const { part, rock, solid, random } = kit
  const { tree, bush, palm } = plants
  const main = routes[0]
  const blossom = blooms()
  const flower = (x, y, z, size, color) =>
    part(crown, x, y, z, size, size * 0.65, size, color, x + z, 0, 0.24, blossom, 113)
  const reds = [0xff5b28, 0xff3523, 0xff8b29]
  // Flowering silk-cottons line the home sector. Leave the central lawn
  // open and keep beneath the height of the wayfinding arrows at the bends.
  for (let s = 3436; s <= 3890; s += 11.6)
    for (const side of [-1, 1]) {
      const p = deck(main, s),
        [x, , z] = offset(p, (14.94 + random() * 3.1) * side),
        y = land.at(x, z)
      if (y < 1 || land.near(x, z) < 5.2 || (U(x) > 839 && U(x) < 906 && V(z) < 526 && V(z) > 420))
        continue
      const h = 8.4 + random() * 3.6
      tree(x, y - 0.37, z, h)
      for (let i = 0; i < 17; i++) {
        const angle = i * 2.4
        flower(
          x + cos(angle) * h * 0.41,
          y + h * (0.68 + random() * 0.28),
          z + sin(angle) * h * 0.41,
          1.14 + random() * 0.49,
          reds[i % 3],
        )
      }
      bush(x, y, z, 1.54, 0xfd3729)
    }
  for (let s = 15; s <= 72; s += 7.5) {
    const p = deck(main, s),
      [x, , z] = offset(p, 14.65)
    palm(x, land.at(x, z) - 0.32, z, 10.6)
  }
  for (const [start, end] of [
    [13, 78],
    [261, 510],
    [592, 1372],
    [1485, 1650],
    [2469, 2880],
    [2988, 3102],
    [3393, 3970],
  ]) {
    for (let s = start; s < end; s += 3.5) {
      const p = deck(main, s),
        side = random() < 0.5 ? -1 : 1
      const [x, , z] = offset(p, side * (11.57 + random() * 7.6)),
        y = land.at(x, z)
      const gap = land.near(x, z)
      if (y < 1.3 || gap < 2.32 || abs(land.at(x + 1.3, z) - land.at(x - 1.3, z)) > 3) continue
      const tint =
        s > 3420 ? 0xff5786 : random() < 0.54 ? 0xfffaea : random() < 0.54 ? 0xffca27 : 0xff502b
      if (random() < 0.16) part(rock, x, y - 0.2, z, 1.08, 0.7, 0.84, 0x949389, s, 0.3, 0.24, solid, 113)
      for (let i = 0; i < 6; i++) {
        const a = x + sin(i * 2.4) * 1.53,
          b = z + cos(i * 2.4) * 1.53
        if (land.near(a, b) < 1.38) continue
        const h = land.at(a, b),
          r = 0.19 + random() * 0.39
        part(
          rock,
          a,
          h + 0.08,
          b,
          r + 0.26,
          0.27,
          r + 0.27,
          i % 2 ? 0x81b330 : 0x62ac2f,
          b,
          0,
          0,
          solid,
          113,
        )
        flower(a, h + 0.34, b, r, tint)
      }
    }
  }
  // Frame the harbour and the view from the bridge with layered greenery.
  for (const [u, v] of [
    [466, 260],
    [472, 220],
    [435, 305],
    [399, 321],
    [406, 331],
    [661, 278],
    [667, 317],
    [638, 160],
    [693, 358],
    [714, 421],
    [705, 456],
  ]) {
    for (let i = 0; i < 52; i++) {
      const x = X(u) + random() * 37 - 18,
        z = Z(v) + random() * 35 - 17,
        y = land.at(x, z)
      if (y < 1.54 || land.near(x, z) < 5.8) continue
      const size = 1 + random() * 1.55
      plants.leaf(x, y, z, size, i % 3 ? 0x77b032 : 0x8bb42e)
      if (i % 4 === 0) flower(x, y + size * 0.84, z, 0.69, 0xff632a)
    }
  }
}
