import { adaptiveQuality } from './quality.js'
const storageKey = 'east_controls_v1'

export function setupControls(release, setGraphics) {
  const panel = document.getElementById('controlPanel')
  const ranges = panel.querySelectorAll('input[type=range]')
  const mouseWalk = panel.querySelector('#mouseWalk')
  const invert = panel.querySelector('#invertLook')
  const daylight = panel.querySelector('#daylightShading')
  daylight.defaultChecked = matchMedia('(pointer: fine)').matches
  const status = panel.querySelector('[role=status]')
  const choices = [...panel.querySelectorAll('[name=quality]')]
  const info = panel.querySelector('#qualityInfo')
  const adaptive = adaptiveQuality((profile) => {
    settings.graphics = profile
    setGraphics(profile)
    const details = {
      auto: '当前为' + profile.label + '，根据本机帧率自动调整。',
      low: '降低 3D 分辨率，简化远景，优先保持流畅。',
      medium: '适当降低 3D 分辨率，兼顾清晰度和流畅度。',
      high: '保留完整分辨率和远景细节，可开启增强光影。',
    }
    info.textContent = details[settings.quality]
  })
  const settings = {
    rendered(now) {
      if (settings.quality === 'auto' && !document.hidden && !panel.open) adaptive.frame(now)
    },
  }
  document.addEventListener('visibilitychange', adaptive.reset)
  window.addEventListener('resize', adaptive.reset)

  function refresh() {
    for (const input of ranges) {
      const delay = input.name === 'delay'
      settings[input.name] = input.valueAsNumber / (delay ? 10 : 100)
      const text = delay ? settings.delay.toFixed(1) + ' 秒' : input.value + '%'
      input.nextElementSibling.value = text
      input.setAttribute('aria-valuetext', text)
    }
    settings.mouseWalk = mouseWalk.checked
    settings.vertical = invert.checked ? -1 : 1
    settings.daylight = daylight.checked
    const mode = choices.find((input) => input.checked).value
    if (mode !== settings.quality) {
      settings.quality = mode
      adaptive.select(mode)
    }
    daylight.disabled = mode === 'low' || mode === 'medium'
  }

  function save() {
    refresh()
    try {
      const values = Object.fromEntries(Array.from(ranges, (input) => [input.name, input.valueAsNumber]))
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          ...values,
          quality: settings.quality,
          walkMode: mouseWalk.checked ? 'mouse' : 'keyboard',
          invert: invert.checked,
          daylight: daylight.checked,
        }),
      )
      status.textContent = '已保存到此浏览器'
    } catch {
      status.textContent = '当前浏览器无法保存，仅本次生效'
    }
  }

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    for (const input of ranges) {
      const value = saved?.[input.name]
      if (Number.isFinite(value) && value >= +input.min && value <= +input.max) input.value = value
    }
    const choice = choices.find((input) => input.value === saved?.quality)
    if (choice) choice.checked = true
    // Earlier builds saved mouseWalk=true even without a deliberate opt-in.
    mouseWalk.checked = saved?.walkMode === 'mouse'
    invert.checked = saved?.invert === true
    if (typeof saved?.daylight === 'boolean') daylight.checked = saved.daylight
  } catch {
    status.textContent = '无法读取偏好，已使用默认设置'
  }
  refresh()
  panel.oninput = save
  panel.onkeydown = panel.onkeyup = (event) => event.stopPropagation()
  panel.querySelector('#resetControls').onclick = () => {
    for (const input of ranges) input.value = input.defaultValue
    choices[0].checked = true
    mouseWalk.checked = false
    invert.checked = false
    daylight.checked = daylight.defaultChecked
    save()
  }
  panel.querySelector('header button').onclick = () => panel.close()
  panel.querySelector('#doneControls').onclick = () => panel.close()
  for (const button of document.querySelectorAll('[aria-controls="controlPanel"]')) {
    button.onclick = () => {
      release()
      adaptive.reset()
      panel.showModal()
      panel.querySelector('section').scrollTop = 0
    }
  }
  return settings
}
