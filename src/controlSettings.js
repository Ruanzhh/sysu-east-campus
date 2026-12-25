const storageKey = 'east_controls_v1'

export function setupControls(release) {
  const panel = document.getElementById('controlPanel')
  const ranges = panel.querySelectorAll('input[type=range]')
  const invert = panel.querySelector('#invertLook')
  const daylight = panel.querySelector('#daylightShading')
  daylight.defaultChecked = matchMedia('(pointer: fine)').matches
  const status = panel.querySelector('[role=status]')
  const settings = {}

  function refresh() {
    for (const input of ranges) {
      const delay = input.name === 'delay'
      settings[input.name] = input.valueAsNumber / (delay ? 10 : 100)
      const text = delay ? settings.delay.toFixed(1) + ' 秒' : input.value + '%'
      input.nextElementSibling.value = text
      input.setAttribute('aria-valuetext', text)
    }
    settings.vertical = invert.checked ? -1 : 1
    settings.daylight = daylight.checked
  }

  function save() {
    refresh()
    try {
      const values = Object.fromEntries(Array.from(ranges, (input) => [input.name, input.valueAsNumber]))
      localStorage.setItem(
        storageKey,
        JSON.stringify({ ...values, invert: invert.checked, daylight: daylight.checked }),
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
    invert.checked = false
    daylight.checked = daylight.defaultChecked
    save()
  }
  panel.querySelector('header button').onclick = () => panel.close()
  panel.querySelector('#doneControls').onclick = () => panel.close()
  for (const button of document.querySelectorAll('[aria-controls="controlPanel"]')) {
    button.onclick = () => {
      release()
      panel.showModal()
      panel.querySelector('section').scrollTop = 0
    }
  }
  return settings
}
