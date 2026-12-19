import { $, clamp } from './engine.js'
import { forms } from './egret.js'
import { HELI } from './flight.js'
import { nitroTime, sprayWindow } from './gtDrive.js'
import skin from './gt.css' with { type: 'text' }

export function cockpit(tap) {
  const style = document.createElement('style')
  style.textContent = skin
  document.head.append(style)
  const classes = document.body.classList
  $('gauge').insertAdjacentHTML(
    'beforeend',
    `
    <div class="gt-only" id="gtPanel">
      <div id="gtStatus"></div>
      <div class="charge"><span id="gtAmount"></span><i><b></b></i><i><b></b></i></div>
     </div>
    <div id="flightPanel" hidden>
      <div id="flightStatus"></div>
      <div class="altitude">离地 <b id="heliHeight">0</b> m <span id="heliClimb"></span></div>
      <div id="landingZone"></div>
    </div>`,
  )
  $('keys').insertAdjacentHTML(
    'afterend',
    `
    <div class="gt-only" id="gtKeys">
      <span class="wide"><kbd>↑ ↓ ← →</kbd> 驾驶</span>
      <kbd>Shift</kbd>漂移<kbd>Ctrl / N</kbd>氮气<kbd>X</kbd>小喷
      <span class="extra"><kbd>空格</kbd> 刹车</span><kbd>V</kbd>下车
      <span class="wide"><kbd>M</kbd> 地图</span>
    </div>
    <div id="flightKeys">
      <span><kbd>W S</kbd>前后 <kbd>A D</kbd>转向</span>
      <kbd>空格</kbd>上升 <kbd>X</kbd>下降
      <span class="dash"><kbd>Shift</kbd>加速</span>
      <kbd>C</kbd>视角 <kbd>V</kbd><span id="heliAction">下机</span>
    </div>`,
  )
  $('mobile').insertAdjacentHTML(
    'beforeend',
    `<div id="gtTouch">
    <button id="gtN" data-key="KeyN">氮气</button>
    <button id="gtX" data-key="KeyX">小喷</button>
    </div>
    <div id="heliTouch">
      <button id="heliUp" data-key="FlyUp">上升</button>
      <button id="heliDown" data-key="KeyX">下降</button>
      <button id="heliCam" data-key="FlyView">视角</button>
    </div>`,
  )
  $('impact').insertAdjacentHTML(
    'beforebegin',
    '<div class="gt-only" id="gtWind" aria-hidden="true"></div>',
  )
  $('gtKeys').insertAdjacentHTML(
    'beforebegin',
    '<div id="x1Dock" aria-label="切换白鹭形态" hidden>' +
      forms
        .slice(1)
        .map(({ title }, i) => '<button type="button"><b>' + (i + 1) + '</b>' + title + '</button>')
        .join('') +
      '</div>',
  )
  const switches = [...$('x1Dock').children]
  switches.forEach((b, i) => (b.onclick = () => tap('Digit' + (i + 1))))
  const bars = document.querySelectorAll('#gtPanel i')
  const drift = document.querySelector('[data-key="TouchBoost"]')
  const swap = document.querySelector('[data-key="KeyV"]')
  const reverse = document.querySelector('[data-key="KeyS"]')
  function show(on, form = 0) {
    const heli = on && form === HELI
    classes.toggle('gt', on)
    classes.toggle('helicopter', heli)
    drift.textContent = on && !heli ? '漂移' : '加速'
    reverse.textContent = heli ? '后退' : '减速'
    if (!heli) {
      swap.textContent = '换乘'
      clearFlight()
    }
    $('x1Dock').hidden = !on || !form || heli
    if (on && form && !heli)
      switches.forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === form)))
    if (on) $('mode').textContent = heli ? '云雀 H2' : form ? '白鹭 · ' + forms[form].title : '木棉 GT'
    else {
      classes.remove('sliding', 'boosting', 'spraying')
      delete $('mode').dataset.gear
    }
  }
  function draw(car, v) {
    const { nitro, boost, sprays, charge, drift, window } = car
    const bottles = Math.floor(charge)
    const gear = v < -0.01 ? 'R' : v < 0.01 ? 'N' : 'D' + Math.min(5, 1 + Math.floor(v / 10.5))
    if ($('mode').dataset.gear !== gear) $('mode').dataset.gear = gear
    const status = drift
      ? '漂移  ' + Math.round((Math.abs(car.slip) * 180) / Math.PI) + '°'
      : sprays
        ? (sprays === 2 ? '双喷' : '小喷') + '可用 ' + window.toFixed(1) + 's'
        : boost
          ? nitro
            ? '氮气 + 小喷'
            : '小喷'
          : nitro
            ? '氮气  ' + nitro.toFixed(1) + 's'
            : bottles === 2
              ? '氮气已满'
              : !bottles
                ? '漂移集气'
                : car.brake
                  ? '制动'
                  : '氮气就绪'
    if ($('gtStatus').textContent !== status) $('gtStatus').textContent = status
    $('gtAmount').textContent = 'N₂O ×' + bottles
    bars.forEach((bar, i) => {
      bar.classList.toggle('full', i < bottles)
      bar.firstElementChild.style.width = clamp(charge - i, 0, 1) * 100 + '%'
    })
    $('gauge').style.setProperty(
      '--run',
      100 * (sprays ? window / sprayWindow : nitro / nitroTime) + '%',
    )
    $('gtN').classList.toggle('ready', bottles > 0 && !nitro)
    $('gtX').classList.toggle('ready', !!sprays)
    classes.toggle('sliding', !!drift)
    classes.toggle('boosting', !!nitro)
    classes.toggle('spraying', !!boost)
  }
  function clearFlight() {
    if (!$('flightPanel').hidden) $('flightPanel').hidden = true
  }
  function flight(f, v, pilot, heading) {
    $('flightPanel').hidden = false
    const h = Math.max(0, f.y - f.ground)
    const text = (el, s) => {
      if (el.textContent !== s) el.textContent = s
    }
    const status =
      f.warning ||
      (f.landing
        ? '自动降落'
        : !f.air
          ? '已着陆'
          : Math.abs(f.climb) > 0.45
            ? f.climb > 0
              ? '爬升'
              : '下降'
            : Math.abs(v) < 0.5
              ? '悬停'
              : '巡航')
    const direction = Math.round(180 - (heading * 180) / Math.PI)
    const bearing = ((direction % 360) + 360) % 360
    const compass = '北 东北 东 东南 南 西南 西 西北'.split(' ')[Math.round(bearing / 45) % 8]
    text($('flightStatus'), pilot && f.air ? status + (f.landing ? ' · L 取消' : ' · L 降落') : status)
    $('flightStatus').style.pointerEvents = pilot && f.air ? 'auto' : 'none'
    $('flightStatus').style.cursor = 'pointer'
    text($('heliHeight'), h.toFixed(h < 10 ? 1 : 0))
    text(
      $('heliClimb'),
      (f.climb > 0.1 ? '↑' : f.climb < -0.1 ? '↓' : '') + Math.abs(f.climb).toFixed(1) + ' m/s',
    )
    text(
      $('landingZone'),
      !f.air ? (pilot ? '按住上升起飞' : '等待起飞') : f.pad ? '下方可降落' : '下方无法降落',
    )
    $('flightPanel').classList.toggle('caution', !!f.warning || !f.pad)
    if (pilot) {
      const label = f.air ? '跳机' : '下机'
      text(swap, label)
      text($('heliAction'), label)
      const gear = compass + ' ' + String(bearing).padStart(3, '0') + '°'
      if ($('mode').dataset.gear !== gear) $('mode').dataset.gear = gear
    }
  }
  return { show, draw, flight, clearFlight }
}
