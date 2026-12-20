import { puzzleFor, replay } from './nightPuzzles.js'
const prompts = {
  card: ['散落的借书证', '按编号从小到大收回五张卡片。'],
  panel: ['备用配电箱', '点开关会同时翻转左右相邻的灯。让五盏灯全部亮起。'],
  echo: ['无人广播', '记住四次闪光，按相同顺序输入。可以重听。'],
  key: ['断裂的钥匙', '点击四根锁针调节高度，与刻在锁上的齿纹一致。'],
  radio: ['失联的电台', '调整频率和振幅，让白线与绿色信号重合。'],
}
export function nightDesk(release, tone, submit) {
  const el = document.createElement('dialog')
  el.id = 'nightDesk'
  el.innerHTML = `<small>东校档案　/　现场调查</small><h2></h2><p></p><div class="instrument"></div><div class="pads"></div><output aria-live="polite"></output><footer><button>暂时离开</button><button>重置</button></footer>`
  document.body.append(el)
  const get = (s) => el.querySelector(s)
  let p,
    point,
    inputs = [],
    busy = false,
    timer
  function close() {
    clearTimeout(timer)
    el.close()
    point = null
  }
  get('footer button').onclick = close
  el.oncancel = close
  function restart() {
    clearTimeout(timer)
    inputs = []
    busy = false
    get('output').textContent = ''
    draw()
    if (p.kind === 'echo') {
      busy = true
      let step = 0
      const pads = get('.pads').children
      function blink() {
        for (const b of pads) b.classList.remove('lit')
        if (step === 8) {
          busy = false
          get('output').textContent = '轮到你了'
          return
        }
        if (step % 2 === 0) {
          const i = p.goal[step / 2]
          pads[i].classList.add('lit')
          tone([294, 370, 440, 587][i], 0.32)
        }
        timer = setTimeout(blink, step++ % 2 ? 180 : 460)
      }
      timer = setTimeout(blink, 400)
    }
  }
  get('footer button:last-child').onclick = restart
  function input(i) {
    if (!point || busy) return
    inputs.push(i)
    const state = replay(p, inputs)
    if (!state) {
      inputs = []
      tone(100)
      get('output').textContent = '顺序有误，已清空。再试一次。'
    } else if (state.solved) {
      const index = point.i
      close()
      submit(index, inputs)
      return
    } else {
      tone(294 + i * 73, 0.17)
      get('output').textContent = p.initial
        ? '已操作 ' + inputs.length + ' / 48 次'
        : '已确认 ' + inputs.length + ' / ' + p.goal.length
    }
    draw()
  }
  function draw() {
    const { kind, goal } = p
    const { row } = replay(p, inputs)
    const display = get('.instrument')
    display.replaceChildren()
    if (kind === 'radio') {
      const canvas = document.createElement('canvas')
      canvas.width = 680
      canvas.height = 160
      const c = canvas.getContext('2d')
      for (const [values, color] of [
        [goal, '#59ebac'],
        [row, '#fff5d9'],
      ]) {
        c.beginPath()
        for (let x = 0; x < 680; x++)
          c.lineTo(x, 80 + Math.sin((x * (values[0] + 1) * Math.PI) / 340) * (values[1] + 1) * 11)
        c.strokeStyle = color
        c.lineWidth = values === goal ? 7 : 3
        c.stroke()
      }
      display.append(canvas, '目标频率 ' + goal[0] + '　目标振幅 ' + goal[1])
    } else if (kind === 'key') display.textContent = '齿纹　' + goal.join('　')
    else if (kind === 'panel') display.textContent = '供电　' + row.reduce((a, b) => a + b, 0) + ' / 5'
    else display.textContent = goal.map((_, i) => (i < row.length ? '●' : '○')).join('　')
    const pads = get('.pads')
    pads.replaceChildren()
    goal.forEach((_, i) => {
      const b = document.createElement('button')
      b.textContent =
        kind === 'card'
          ? p.numbers[i]
          : kind === 'panel'
            ? row[i]
              ? '亮'
              : '灭'
            : kind === 'echo'
              ? '甲乙丙丁'[i]
              : kind === 'key'
                ? row[i]
                : ['频率 ', '振幅 '][i] + row[i]
      if (kind === 'key') b.style.setProperty('--fill', row[i] * 25 + '%')
      b.disabled = kind === 'card' && row.includes(i)
      b.classList.toggle('lit', kind === 'panel' && !!row[i])
      b.onclick = () => input(i)
      pads.append(b)
    })
  }
  return {
    get active() {
      return el.open
    },
    open(round, target) {
      if (el.open) return
      release()
      point = target
      p = puzzleFor(round, point)
      el.dataset.game = p.kind
      const [title, tip] = prompts[p.kind]
      get('h2').textContent = title
      get('p').textContent = point.story ? point.story + '　' + tip : tip
      get('footer button:last-child').textContent = p.kind === 'echo' ? '重听' : '重置'
      el.showModal()
      restart()
    },
    sync(m, user) {
      if (point && (m.paused || user.down || user.ghost || m.night.done & (1 << point.i))) close()
    },
    close,
  }
}
