import { $, clamp } from './engine.js'
import { forms } from './egret.js'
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
    </div>`,
  )
  $('mobile').insertAdjacentHTML(
    'beforeend',
    `<div id="gtTouch">
    <button id="gtN" data-key="KeyN">氮气</button>
    <button id="gtX" data-key="KeyX">小喷</button>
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
  function show(on, form = 0) {
    classes.toggle('gt', on)
    drift.textContent = on ? '漂移' : '加速'
    $('x1Dock').hidden = !on || !form
    if (on && form) switches.forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === form)))
    if (on) $('mode').textContent = form ? '白鹭 · ' + forms[form].title : '木棉 GT'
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
  return { show, draw }
}
