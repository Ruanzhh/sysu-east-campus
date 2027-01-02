import { T, scene } from '../engine.js'
import { stairLights } from '../nightPath.js'
import { tableLights } from '../nightIncidents.js'
import { moveSignal } from '../nightMarkers.js'
import { atTime } from './archive.js'
import { cue, items } from './cues.js'
import { prompts } from './actions.js'
import { title, artifact } from '../absence/evidence.js'
import { gearButton, gearCards } from '../absence/gearCards.js'
import { phaseName, sites } from '../absence/story.js'
import { titles } from '../absence/tasks.js'

function surface(w, h) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el
}

export function replayHud(root, { renderChart, ground }) {
  const stairs = stairLights(),
    rack = tableLights()
  const signal = new T.Mesh(new T.OctahedronGeometry(0.48), new T.MeshBasicMaterial({ color: 0xffcc85 }))
  scene.add(signal)
  signal.visible = false
  stairs.begin()
  const hud = surface(1920, 1080),
    pointer = surface(1920, 1080)
  for (const el of [hud, pointer]) {
    Object.assign(el.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
    })
    el.hidden = true
  }
  hud.className = 'recordedHud'
  pointer.className = 'recordedPointer'
  root.prepend(hud)
  root.append(pointer)
  const c = hud.getContext('2d'),
    pen = pointer.getContext('2d')
  const mini = surface(420, 420),
    big = surface(1420, 1750)
  const pictures = new Map(['lamp', 'camera'].map((k) => [k, gearButton(k).firstElementChild]))
  let lastRound, chartKey, previousTargets, targets
  const gold = '#ffda8e',
    mint = '#72efd0'
  function box(x, y, w, h, fill = '#0a2028ed', stroke = '#63928999', radius = 16) {
    c.beginPath()
    c.roundRect(x, y, w, h, radius)
    c.fillStyle = fill
    c.fill()
    c.lineWidth = 1.5
    c.strokeStyle = stroke
    c.stroke()
  }
  function text(str, x, y, size = 22, color = '#fff', align = 'left', width = 1500) {
    c.font = '600 ' + size + 'px system-ui'
    c.fillStyle = color
    c.textAlign = align
    c.fillText(str, x, y, width)
  }
  function picture(k, seed, x, y, w, h) {
    if (!pictures.has(k)) pictures.set(k, artifact(k, seed, true))
    const el = pictures.get(k)
    const sw = el.naturalWidth || el.width,
      sh = el.naturalHeight || el.height
    if (!sw || !sh) return
    const scale = Math.min(w / sw, h / sh)
    c.drawImage(el, x + (w - sw * scale) / 2, y + (h - sh * scale) / 2, sw * scale, sh * scale)
  }
  function cursor(row, ms, click, buttons) {
    if (!row) return
    const age = ms - row[0]
    if (age > (click ? 420 : 1600)) return
    const [, , , u, v, anchor] = row
    const [x, y] =
      anchor === 30 ? [420 + u * 0.71, 100 + v * 0.875] : buttons[anchor] || [u * 1.92, v * 1.08]
    if (pointer.hidden) pen.clearRect(0, 0, 1920, 1080)
    pointer.hidden = false
    pen.save()
    pen.translate(x, y)
    pen.lineWidth = 3
    pen.beginPath()
    if (click) {
      pen.globalAlpha = 1 - age / 420
      pen.arc(0, 0, 10 + age * 0.065, 0, Math.PI * 2)
      pen.strokeStyle = gold
    } else {
      pen.moveTo(0, 0)
      pen.lineTo(4, 27)
      pen.lineTo(10, 20)
      pen.lineTo(17, 32)
      pen.lineTo(22, 29)
      pen.lineTo(15, 17)
      pen.lineTo(26, 15)
      pen.closePath()
      pen.fillStyle = 'white'
      pen.fill()
      pen.strokeStyle = '#152527'
    }
    pen.stroke()
    pen.restore()
  }
  return (tape, match, ms, id, last, active) => {
    const s = match?.night
    pointer.hidden = true
    hud.hidden = !active || s.mode === 'intro' || !!match.finished
    signal.visible = false
    if (hud.hidden) {
      stairs.target(0, 0, 0)
      rack.show(0)
      return
    }
    const frame = tape.frames[Math.max(0, atTime(tape.frames, ms))]
    const player = frame?.[1].find((p) => p.seat === id)
    if (!player) {
      hud.hidden = true
      stairs.target(0, 0, 0)
      rack.show(0)
      return
    }
    const alive = frame[1].filter((p) => !p.ghost && !p.down && p.playing !== false)
    rack.show(
      ...[s.lamps, s.cameras].map(
        (list) => alive.filter((p) => !Array.isArray(list) || !list.includes(p.seat)).length,
      ),
    )
    const [x, z, yaw, speed, , level = 0] = player.pose
    const view = frame[2]?.[id]
    const seed = match.round
    if (lastRound !== seed) {
      for (const k of items) pictures.delete(k)
      lastRound = seed
    }
    const stage = s.stage ?? 0
    const signature = JSON.stringify([seed, stage, s.side, s.back, s.spots, s.cast?.length])
    if (signature !== previousTargets) {
      targets = (
        sites({ ...s, spots: Array.isArray(s.spots) ? s.spots : null, stage }, seed) || []
      ).filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.z) && typeof p.name === 'string')
      previousTargets = signature
      chartKey = null
    }
    const distance = (p) => Math.hypot(p.x - x, p.z - z)
    const step = stairs.target(x, z, !s.back && s.done && !player.ghost ? level : 0)
    const goal = step || targets.slice().sort((a, b) => distance(a) - distance(b))[0]
    if (goal && Number.isFinite(goal.level)) {
      signal.visible = true
      moveSignal(signal, ground, goal, x, z, (frame[4] || 0) / 1000, s.back, step || stage === 4)
    }
    const [, , , mode = 0, scroll = 0] = last(cue.menu) || []
    const [, , , hint = 0, battery = 101, cool = 0, energy = 101, invincible, count] =
      last(cue.hud) || []
    const action = last(cue.interact)
    const pressed = ms - action?.[0] < 360
    const label = prompts[pressed ? action[3] || hint : hint]
    const pages = (s.pages || []).filter((k) => k && items.includes(k))
    const tickets = pages.filter((k) => String(k).startsWith('ticket')).length
    const tools = []
    if (Array.isArray(s.lamps) && s.lamps.includes(id)) tools.push('lamp')
    if (Array.isArray(s.cameras) && s.cameras.includes(id)) tools.push('camera')
    const buttons = { 21: [146, 908], 22: [1460, 150], 23: [180, 164], 24: [95, 324], 25: [960, 710] }
    c.clearRect(0, 0, 1920, 1080)
    const full = mode === 2
    const canvas = full ? big : mini
    const key = [frame[0], full, id, x, z, yaw, level].join()
    const [, , , qx, qy, qz, qw] = view || []
    const heading = Number.isFinite(qw)
      ? Math.atan2(-2 * (qx * qz + qw * qy), 2 * (qx * qx + qy * qy) - 1)
      : yaw
    if (key !== chartKey) {
      renderChart(full, x, z, heading, yaw, false, { canvas, targets, players: frame[1], id, level })
      chartKey = key
    }
    if (full) {
      box(0, 0, 1920, 1080, '#020a10ba')
      box(396, 76, 1128, 923)
      c.drawImage(big, 420, 100, 710, 875)
      text('东校园地图', 1170, 158, 32, gold)
      text('×', 1460, 155, 32)
      text(phaseName[stage], 1170, 230, 23, mint)
      targets.forEach((p, i) => text(p.name, 1170, 280 + i * 44, 22, 'white', 'left', 320))
      text('M   收起地图', 1170, 938, 20)
    } else {
      c.save()
      c.beginPath()
      c.arc(146, 908, 110, 0, Math.PI * 2)
      c.clip()
      c.drawImage(mini, 36, 798, 220, 220)
      c.restore()
      c.strokeStyle = '#faf3d8'
      c.lineWidth = 4
      c.stroke()
      text('东校漫游', 42, 65, 30)
      box(32, 97, 332, 132)
      text('东校异闻录    /    02:00', 53, 133, 18, gold)
      text(goal?.name || phaseName[stage], 53, 175, 24, 'white', 'left', 290)
      const angle = heading - Math.atan2(goal?.x - x, goal?.z - z)
      const arrow = '↑↗→↘↓↙←↖'[(Math.round((angle * 4) / Math.PI) + 16) % 8]
      text(
        label ||
          (goal
            ? arrow +
              ' ' +
              Math.ceil(distance(goal)) +
              ' m  ·  ' +
              (step ? '跟随绿色箭头' : 'M 查看目标')
            : ''),
        53,
        209,
        18,
        mint,
        'left',
        290,
      )
      box(32, 235, 332, 112)
      text('生存手册    Tab', 53, 269, 19, gold)
      const task =
        s.mode === 'loot'
          ? 'R 拾取车票'
          : titles[s.team?.kind] || (stage === 4 ? (s.back ? '折返三饭' : '前往撤离点') : '寻找车票')
      text(phaseName[stage] + ' · ' + task, 53, 301, 18, 'white', 'left', 290)
      text('物品    B', 53, 331, 18, gold)
      const status = [
        '02:00   ' + phaseName[stage],
        count ? count + (stage === 4 ? '只追你' : '只异象') : '',
        stage === 4 ? '撤离 · 冲刺∞' : tickets + '/4 车票',
        invincible ? '无敌' : '',
        view?.[8] != null ? '生命 ' + view[8] : '',
        tools.includes('lamp')
          ? 'F ' +
            (player.nightGear?.[0] ? '灯亮' : '灯灭') +
            (stage === 4 ? '∞' : battery <= 100 ? battery + '%' : '')
          : '未拿手电',
        tools.includes('camera') ? 'C ' + (cool ? cool + 's' : '拍照') : '未拿相机',
      ]
        .filter(Boolean)
        .join('  ·  ')
      c.font = '600 19px system-ui'
      const width = Math.min(c.measureText(status).width + 52, 1120)
      box(960 - width / 2, 817, width, 48, count ? '#721d32ed' : '#101826ed')
      text(status, 960, 848, 19, 'white', 'center', width - 30)
      if (energy <= 100) {
        text('体力', 1715, 907, 18)
        box(1766, 893, 112, 11, '#102728')
        if (energy) box(1766, 893, 1.12 * energy, 11, mint)
      }
      text(
        Math.round(Math.abs(speed || 0) * 3.6)
          .toString()
          .padStart(2, '0'),
        1838,
        983,
        60,
        '#fff',
        'right',
      )
      text('KM/H', 1848, 981, 15, gold)
      box(590, 1005, 740, 48)
      text(
        'W A S D   移动      Shift   加速      R   调查      F   手电      C   拍照      B   物品      M   地图',
        960,
        1036,
        19,
        'white',
        'center',
        703,
      )
      const got = last(cue.collected)
      if (ms - got?.[0] < 1350 && !last(cue.page)?.[3]) {
        box(719, 752, 482, 48)
        text('已拾取' + prompts[got[3]].slice(4), 960, 784, 21, mint, 'center', 450)
      }
      if (label || pressed) {
        box(727, 685, 466, 60, pressed ? '#805423f5' : '#111923ee', gold)
        text(label || 'R', 960, 725, 27, gold, 'center', 435)
      }
    }
    if (mode === 1) {
      box(0, 0, 1920, 1080, '#03080ca8')
      box(530, 152, 860, 776)
      text('随身物品', 578, 220, 34, gold)
      text('收起  B', 1250, 216, 20)
      buttons[1] = [1290, 208]
      text('线索全队共享 · 查看时游戏继续', 578, 259, 19)
      const entries = [
        ...tools,
        ...(tickets === 4
          ? ['ticketFull', ...pages.filter((k) => !String(k).startsWith('ticket'))]
          : pages),
      ]
      c.save()
      c.beginPath()
      c.rect(548, 280, 825, 620)
      c.clip()
      const dy = Math.min(scroll, Math.max(0, Math.ceil(entries.length / 4) * 202 - 608))
      entries.forEach((k, i) => {
        const a = 565 + (i % 4) * 200,
          b = 286 + Math.floor(i / 4) * 202 - dy
        buttons[i + 2] = [a + 91, b + 90]
        box(a, b, 183, 186, '#193439')
        picture(k, seed, a + 12, b + 10, 159, 126)
        text(gearCards[k]?.name || title(k), a + 91, b + 164, 18, gold, 'center', 165)
      })
      c.restore()
      if (!entries.length) text('还没有收集到线索。', 578, 342, 20)
    }
    if (mode === 3 || mode === 4) {
      const k = mode === 3 ? 'lamp' : 'camera'
      box(0, 0, 1920, 1080, '#03080ca8')
      box(580, 205, 760, 670)
      picture(k, seed, 697, 250, 526, 320)
      text(gearCards[k].name, 960, 642, 36, gold, 'center')
      gearCards[k].text
        .split(/(?<=。)/)
        .forEach((line, i) => text(line, 960, 707 + i * 38, 23, 'white', 'center', 680))
      text('返回背包   Esc', 960, 824, 20, mint, 'center')
    }
    const click = last(cue.click),
      move = last(cue.pointer)
    cursor(move?.[0] >= (click?.[0] ?? -1) ? move : click, ms, false, buttons)
    cursor(click, ms, true, buttons)
  }
}
