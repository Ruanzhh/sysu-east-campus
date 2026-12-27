// Small print seen at arm's length. Each design is painted once into the
// existing atlas. A spine strip covers a set of matching bound volumes.
const cream = '#f1e7cb',
  carbon = '#203030',
  red = '#97362c',
  teal = '#195e5a'
const song = '"Songti SC","STSong","SimSun",serif'
const pen = '"Kaiti SC","KaiTi","STKaiti",' + song
const mono = '"SFMono-Regular",Consolas,monospace'
export const printSizes = {
  spine: 192,
  folder: 160,
  rail: 180,
  tab: 146,
  carton: 162,
  list: 288,
  slip: 218,
  guide: 244,
  edges: 104,
  schedule: 320,
  sheet: 330,
  timer: 192,
  laptop: 382,
  keys: 200,
  pin: 106,
  vent: 128,
  cork: 236,
  sketch: 284,
  clock: 208,
  notebook: 192,
  grid: 132,
  keypad: 92,
  page: 240,
  volume: 258,
}
export const covers = [
  '#89413b',
  '#335753',
  '#896440',
  '#3d526d',
  '#ccb88b',
  '#505757',
  '#692c34',
  '#37727b',
  '#40403f',
  '#b17843',
  '#d4ceb2',
  '#787d55',
]
// First four cases are in the western collection. Eight titles in each
// class share four cover designs, so changing the subject costs no new mesh.
const subjects = [
  ['B', 'ETHICS', 'LOGIC', 'MIND', 'TIME', 'IDEAS', 'BEING', 'METHODS', 'MORALS'],
  ['K', 'ANCIENT ART', 'HISTORY', 'SILK ROAD', 'ATLAS', 'ORIGINS', 'HERITAGE', 'MODERN ART', 'RECORDS'],
  ['Q', 'BOTANY', 'BIOLOGY', 'ECOLOGY', 'LIFE', 'OCEANS', 'NATURE', 'GENETICS', 'EVOLUTION'],
  ['T', 'DESIGN', 'CITIES', 'THE HOUSE', 'STRUCTURE', 'SPACE', 'SYSTEMS', 'ENERGY', 'URBANISM'],
  ['T', '材料力学', '电子技术', '建筑构造', '城市设计', '图解电路', '机械制图', '建筑史', '工程测量'],
  ['U', '交通工程', '城市轨道', '桥梁设计', '航道学', '路基工程', '隧道工程', '道路测量', '海岸工程'],
  ['X', '环境规划', '海洋环境', '生态修复', '水质监测', '污染控制', '城市环境', '环境化学', '环境工程'],
  ['Z', '年鉴', '文献索引', '百科全书', '图书总目', '文献汇编', '辞海', '卷目索引', '文献辑录'],
  ['Q', '细胞生物学', '植物学', '遗传学', '物种起源', '普通生物学', '生态学', '生物地理', '微生物学'],
]
export const cloth = (edition) => covers[(edition * 5 + Math.floor(edition / 4)) % covers.length]

export function paperwork(c, w, h, spec, rand) {
  const [style, title, sub] = spec.split('|')
  const ink = (
    str,
    x,
    y,
    size,
    color = carbon,
    font = song,
    max = 1 - x,
    align = 'left',
    weight = 600,
  ) => {
    c.font = weight + ' ' + size * h + 'px ' + font
    c.fillStyle = color
    c.textBaseline = 'middle'
    c.textAlign = align
    c.fillText(str, x * w, y * h, max * w)
  }
  const box = (x, y, a, b, color) => {
    c.fillStyle = color
    c.fillRect(x * w, y * h, a * w, b * h)
  }
  const base = (color) => box(0, 0, 1, 1, color)
  const line = (points, color, width = 0.006) => {
    c.strokeStyle = color
    c.lineWidth = Math.max(1, width * w)
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x * w, y * h)
    c.stroke()
  }
  const code = (x, y, b, t) => {
    for (let u = 0; u < 0.95; ) {
      const k = 0.009 + 0.027 * rand()
      box(x + u * b, y, k * b, t, carbon)
      u += k + 0.013 + rand() * 0.021
    }
  }
  if (style === 'spine') {
    const n = Number(sub),
      id = Number(title),
      latin = id < 16
    const list = subjects[Math.floor(id / 4)]
    for (let j = 0; j < n; j++) {
      const x = j / n
      const k = id % 4 === 0 ? 0 : j
      const color = cloth(id + k)
      const pale = color === covers[4] || color === covers[10],
        foil = pale ? '#402b1c' : id % 2 ? '#e9dba5' : '#f0ddbc'
      const str = list[1 + (((id % 4) * 2 + k) % 8)]
      box(x, 0, 1 / n, 1, color)
      box(x, 0, 1 / n, 1, rand() > 0.5 ? '#10070512' : '#fff3de07')
      box(x, 0, 0.052 / n, 1, '#070806c0')
      box(x + 0.072 / n, 0, 0.08 / n, 1, '#fcedd536')
      box(x + 0.85 / n, 0, 0.13 / n, 1, '#10090556')
      if (id % 3 !== 1)
        for (const y of [0.041, 0.066, 0.64, 0.94, 0.962]) box(x + 0.05 / n, y, 0.86 / n, 0.01, foil)
      if (latin) {
        c.save()
        c.translate(w * (x + 0.5 / n), h * 0.105)
        c.rotate(Math.PI / 2)
        ink(str, 0, 0, 0.072, foil, song, (h * 0.48) / w)
        c.restore()
      } else {
        for (let k = 0; k < str.length; k++)
          ink(str[k], x + 0.5 / n, 0.15 + k * 0.09, 0.079, foil, song, 0.77 / n, 'center')
      }
      ink(String(1 + j + id).padStart(2, '0'), x + 0.5 / n, 0.69, 0.056, foil, mono, 0.64 / n, 'center')
      // Cataloguing labels were applied by hand, with an ageing strip
      // of clear tape. Keep the call number aligned to the label itself.
      c.save()
      const at = w * (x + 0.5 / n)
      c.translate(at, h * (0.83 + (rand() - 0.5) * 0.042))
      c.rotate((rand() - 0.5) * 0.105)
      c.translate(-at, -0.83 * h)
      box(x + 0.031 / n, 0.739, 0.942 / n, 0.191, '#d6b87d55')
      box(x + 0.034 / n, 0.759, 0.93 / n, 0.143, rand() < 0.2 ? '#e2cca0' : '#ebe4cc')
      box(x + 0.034 / n, 0.872, 0.93 / n, 0.016, id % 2 ? teal : red)
      ink(list[0] + (32 + id), x + 0.5 / n, 0.797, 0.04, carbon, mono, 0.79 / n, 'center')
      ink('·' + (43 + id + j), x + 0.5 / n, 0.848, 0.039, carbon, mono, 0.8 / n, 'center')
      box(x + 0.118 / n, 0.745, 0.081 / n, 0.173, '#fffbdb47')
      c.restore()
    }
    const shade = c.createLinearGradient(0, 0, 0, h)
    shade.addColorStop(0, '#12100857')
    shade.addColorStop(0.29, '#1e0b0105')
    shade.addColorStop(0.81, '#1007020e')
    shade.addColorStop(1, '#170f0a7d')
    base(shade)
    for (let i = 0; i < 185; i++) box(rand(), rand(), 0.012 / n, 0.002 + rand() * 0.01, '#fff5d45c')
  } else if (style === 'page') {
    base('#e4d9b2')
    const left = title === '0'
    ink(left ? '第六章　生态调查' : '第三节　样地调查', 0.103, 0.067, 0.034)
    box(0.09, 0.104, 0.82, 0.006, '#8d7453')
    for (let j = 0; j < 23; j++) {
      if (!left && j >= 3 && j <= 11) continue
      const y = 0.145 + j * 0.032
      if (left && j > 10 && j < 14) box(0.108, y - 0.005, 0.651, 0.026, '#dab6509a')
      const end = j % 6 === 5 ? 0.413 : 0.892
      for (let x = 0.108; x < end; x += 0.033 + rand() * 0.01)
        box(x, y, 0.017 + rand() * 0.016, 0.017, '#453e32')
    }
    if (!left) {
      for (let j = 0; j < 9; j++) box(0.174 + j * 0.077, 0.265, 0.005, 0.182, '#938466')
      for (let j = 0; j < 6; j++) box(0.178, 0.267 + j * 0.036, 0.615, 0.012, '#978767')
      line(
        [
          [0.19, 0.407],
          [0.31, 0.347],
          [0.46, 0.383],
          [0.68, 0.302],
          [0.753, 0.312],
        ],
        red,
        0.009,
      )
    }
    ink(left ? '148' : '149', 0.459, 0.941, 0.033)
    const shade = c.createLinearGradient(0, 0, w, 0)
    shade.addColorStop(left ? 1 : 0, '#25180791')
    shade.addColorStop(left ? 0.76 : 0.24, '#61452800')
    base(shade)
  } else if (style === 'volume') {
    const pale = Number(sub) === 2
    base(['#254c51', '#523b37', '#c8b083', '#3b485d'][Number(sub)])
    box(0.04, 0, 0.019, 1, '#160f0b60')
    const color = pale ? carbon : cream
    ink('环境科学丛书', 0.157, 0.107, 0.037, color)
    ink(title, 0.151, 0.26, 0.111, color, song, 0.78)
    for (let j = 0; j < 10; j++) {
      const trail = []
      for (let i = 0; i < 35; i++)
        trail.push([
          0.149 + 0.024 * i,
          0.542 + 0.026 * j + 0.047 * Math.cos(i * 0.4 + j * 0.281) - 0.0053 * i,
        ])
      line(trail, '#b4935e', 0.009)
    }
    box(0.123, 0.731, 0.246, 0.173, '#eae5d9')
    ink('X 52', 0.151, 0.765, 0.039, carbon, mono)
    code(0.141, 0.8, 0.194, 0.075)
    ink('东校园馆藏', 0.492, 0.89, 0.041, color)
  } else if (style === 'folder') {
    base(title === '0' ? '#425653' : '#775245')
    box(0.11, 0.09, 0.78, 0.49, '#d5cba9')
    for (const [i, ch] of Array.from(title === '0' ? '合订本' : '索引卷').entries())
      ink(ch, 0.5, 0.174 + i * 0.091, 0.078, carbon, song, 0.61, 'center')
    ink(title === '0' ? '2011' : '2009', 0.5, 0.482, 0.047, red, mono, 0.58, 'center')
    box(0.11, 0.547, 0.78, 0.018, red)
    for (const [r, col] of [
      [0.31, '#bba375'],
      [0.22, '#0b1515'],
    ]) {
      c.fillStyle = col
      c.beginPath()
      c.arc(0.5 * w, 0.803 * h, r * w, 0, Math.PI * 2)
      c.fill()
    }
  } else if (style === 'rail') {
    base('#738079')
    box(0, 0, 0.1, 1, '#344441')
    box(0.86, 0, 0.1, 1, '#b4b19e')
    for (let j = 0; j < 11; j++) {
      box(0.36, 0.02 + j * 0.09, 0.31, 0.046, '#28302d')
      box(0.36, 0.066 + j * 0.09, 0.31, 0.007, '#ceccb1')
    }
  } else if (style === 'tab' || style === 'carton') {
    base('#e4dbbe')
    box(0.045, 0.069, 0.026, 0.87, red)
    ink(title, 0.122, 0.34, 0.348, carbon, song, 0.845)
    box(0.12, 0.572, 0.84, 0.014, teal)
    ink(sub, 0.12, 0.775, 0.19, teal, mono, 0.536)
    code(0.69, 0.674, 0.244, 0.18)
  } else if (style === 'guide') {
    base('#173d39')
    ink(title, 0.09, 0.246, 0.305, cream, song, 0.83)
    box(0.09, 0.454, 0.815, 0.008, '#ad9060')
    const lines = sub.split('/')
    for (let j = 0; j < lines.length; j++)
      ink(lines[j], 0.097, 0.568 + j * 0.127, 0.09, j === 0 ? '#f3d492' : cream, song, 0.819)
  } else if (style === 'edges') {
    base('#cdbb92')
    for (let j = 0; j < 70; j++) box(rand(), 0, 0.009, 1, rand() > 0.5 ? '#4f381328' : '#ffffea48')
    for (let j = 1; j < Number(title); j++) box(j / Number(title) - 0.012, 0, 0.023, 1, '#4f4231')
  } else if (style === 'slip') {
    base('#ede9d8')
    ink('图书馆  /  还书凭条', 0.082, 0.084, 0.069, carbon, song, 0.84)
    ink('RETURN   RECEIPT', 0.084, 0.154, 0.042, carbon, mono)
    box(0.08, 0.226, 0.84, 0.009, carbon)
    ink('归还   22 : 07', 0.082, 0.309, 0.052, carbon, mono)
    ink('馆藏   四层东区', 0.082, 0.408, 0.052)
    ink('状态   待上架', 0.082, 0.508, 0.052)
    code(0.093, 0.64, 0.79, 0.164)
    ink('04 - X / 0027', 0.12, 0.87, 0.044, carbon, mono)
  } else if (style === 'list' || style === 'schedule') {
    const list = style === 'list'
    base('#e6e2cf')
    box(0.036, 0.029, 0.927, 0.149, teal)
    ink(list ? '归架清点表' : '研讨室预约', 0.072, 0.106, 0.081, cream, song, 0.83)
    ink(
      list ? '04 F    /    东区' : title === '317' ? '317    /    大研讨室' : '当日安排    /    3F',
      0.067,
      0.232,
      0.047,
      red,
    )
    const labels = list ? ['区段', '册数', '复核'] : ['时段', '用途', '签到']
    for (let j = 0; j < 3; j++) ink(labels[j], 0.099 + j * 0.292, 0.324, 0.04)
    for (let j = 0; j < 9; j++) {
      const y = 0.287 + j * 0.072
      box(0.071, y, 0.857, 0.003, '#6e807d')
      if (j === 0 || j === 8) continue
      ink(
        list ? ['T', 'TU', 'U', 'V', 'X', 'Z', '合计'][j - 1] : String(6 + j * 2) + ':00',
        0.101,
        y + 0.031,
        0.036,
        carbon,
        mono,
        0.236,
      )
      ink(
        list
          ? ['08', '12', '—', '06', '09', '05', ''][j - 1]
          : ['课设', '读书会', '—', '组会', '—', '讨论', title === '317' ? '面试' : '—'][j - 1],
        0.389,
        y + 0.031,
        0.036,
        carbon,
        pen,
        0.24,
      )
      if (![3, 5].includes(j))
        line(
          [
            [0.73, y + 0.031],
            [0.759, y + 0.052],
            [0.854, y + 0.009],
          ],
          j === 7 ? red : teal,
          0.009,
        )
    }
    for (const x of [0.072, 0.36, 0.654, 0.926]) box(x, 0.29, 0.003, 0.57, '#6e807d')
    ink(list ? '晚班  /  清点后移交' : '预约截止   22:00', 0.079, 0.931, 0.042, red, pen)
  } else if (style === 'sheet') {
    base('#efeadd')
    const version = Number(title)
    box(0.069, 0.056, 0.026, 0.108, teal)
    ink('个人简历', 0.132, 0.104, 0.072, carbon, song)
    ink('RESUME   /   0' + (version + 1), 0.626, 0.137, 0.026, teal, mono, 0.332)
    for (const [i, subject] of ['教育背景', '项目经历', '实习经历', '个人技能'].entries()) {
      const y = 0.236 + i * 0.191
      ink(subject, 0.079, y, 0.036, teal)
      box(0.08, y + 0.027, 0.841, 0.003, '#708883')
      if (i === version + 1) box(0.105, y + 0.069, 0.57, 0.027, '#ebce5d8c')
      for (let k = 0; k < 5; k++) {
        let x = 0.101
        for (let r = 0; r < 3; r++) {
          const len = (0.055 + rand() * 0.185) * (k === 4 ? 0.65 : 1)
          box(x, y + 0.052 + k * 0.022, len, 0.007, '#556463')
          x += len + 0.029
        }
      }
    }
    const Y = 0.427 + version * 0.191
    line(
      [
        [0.154, Y + 0.104],
        [0.475, Y + 0.108],
        [0.541, Y + 0.09],
        [0.73, Y - 0.021],
      ],
      red,
    )
    ink(['写具体些', '删掉', '再改'][version], 0.692, Y - 0.041, 0.044, red, pen, 0.263)
    ink('01 / 01', 0.773, 0.95, 0.019, teal, mono)
  } else if (style === 'timer') {
    base('#0a191d')
    ink('倒计时', 0.283, 0.189, 0.055, cream)
    c.lineWidth = 0.036 * w
    c.strokeStyle = '#d99845'
    c.beginPath()
    c.arc(0.5 * w, h * 0.47, w * 0.439, 0, Math.PI * 1.88)
    c.stroke()
    ink('00:03', 0.14, 0.468, 0.103, '#f5cb88', mono, 0.73)
    box(0.17, 0.831, 0.66, 0.035, '#96ada4')
  } else if (style === 'laptop') {
    base('#19272e')
    box(0, 0, 1, 0.089, '#345350')
    ink('演示文稿     /    模拟面试', 0.042, 0.043, 0.047, '#b0cbc2')
    for (let j = 0; j < 5; j++)
      box(0.027, 0.139 + j * 0.164, 0.161, 0.128, j === 0 ? '#bfc9bf' : '#688786')
    box(0.232, 0.148, 0.724, 0.724, '#b9c5bd')
    box(0.27, 0.206, 0.017, 0.596, teal)
    ink('自我介绍', 0.327, 0.392, 0.135, carbon)
    ink('第  17  次练习', 0.33, 0.625, 0.075, teal)
    ink('01   /   05', 0.787, 0.808, 0.04, teal, mono, 0.138)
    box(0.23, 0.937, 0.54, 0.009, '#729691')
  } else if (style === 'keys' || style === 'keypad') {
    const small = style === 'keypad',
      nx = small ? 3 : 13,
      ny = small ? 4 : 6
    base(small ? '#1a282d' : '#6b7478')
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        box((i + 0.055) / nx, (j + 0.06) / ny, 0.887 / nx, 0.871 / ny, small ? '#455655' : '#171e21')
        if (small)
          ink(
            '123456789*0#'[i + j * 3],
            (i + 0.5) / nx,
            (j + 0.5) / ny,
            0.129,
            cream,
            mono,
            0.19,
            'center',
          )
        else box((i + 0.23) / nx, (j + 0.23) / ny, 0.177 / nx, 0.123 / ny, '#aaa99f')
      }
    if (!small) box(0.241, 0.844, 0.428, 0.143, '#151e20')
  } else if (style === 'cork') {
    base('#8f643e')
    for (let j = 0; j < 8000; j++)
      box(
        rand(),
        rand(),
        0.005 + rand() * 0.012,
        0.005 + rand() * 0.01,
        rand() > 0.45 ? '#48261444' : '#f0c48540',
      )
    for (let j = 0; j < 60; j++) box(rand(), rand(), 0.004, 0.009, '#2c1e157a')
  } else if (style === 'sketch') {
    base('#e9e3cc')
    const draw = title === 'plan'
    ink(draw ? '校园空间调研' : '阶段进度', 0.074, 0.115, 0.093, teal)
    for (let j = 0; j < 11; j++) box(0.077, 0.197 + 0.068 * j, 0.839, 0.003, '#abb8b7')
    for (let j = 0; j < 17; j++) box(0.077 + j * 0.0524, 0.195, 0.0019, 0.682, '#abb8b7')
    if (draw) {
      for (const s of [-1, 1]) {
        const x = 0.5 + s * 0.148
        line(
          [
            [x, 0.684],
            [x + s * 0.188, 0.684],
            [x + s * 0.188, 0.283],
            [x, 0.283],
            [x, 0.487],
            [x - s * 0.149, 0.487],
          ],
          teal,
          0.011,
        )
        for (let j = 0; j < 7; j++) box(x + s * 0.02, 0.293 + j * 0.05, s * 0.126, 0.032, '#43625f')
      }
      line(
        [
          [0.51, 0.799],
          [0.53, 0.561],
          [0.348, 0.54],
          [0.34, 0.33],
          [0.19, 0.34],
        ],
        red,
        0.01,
      )
    } else
      for (let i = 0; i < 6; i++)
        box(
          0.108 + i * 0.08,
          0.235 + i * 0.1,
          0.185 + rand() * 0.203,
          0.058,
          [teal, red, '#b38944'][i % 3],
        )
    ink('03   /   STUDIO', 0.647, 0.934, 0.04, carbon, mono, 0.277)
  } else if (style === 'notebook') {
    base('#dfd8bf')
    for (let j = 0; j < 18; j++) {
      const y = 0.098 + j * 0.047
      box(0.065, y, 0.871, 0.004, '#8c9fa1')
      if (j === 4 || j === 7 || j === 13) box(0.106, y - 0.023, 0.5, 0.024, '#e6bf4a')
      if (j < 14)
        line(
          Array.from({ length: 28 }, (_, i) => [0.111 + i * 0.027, y - 0.008 - rand() * 0.028]),
          j === 7 ? red : '#354565',
        )
      box(0.024, y - 0.037, 0.024, 0.018, '#554938')
    }
  } else if (style === 'clock') {
    base('#303837')
    c.fillStyle = '#d6d4bc'
    c.beginPath()
    c.arc(0.5 * w, 0.5 * h, 0.49 * w, 0, Math.PI * 2)
    c.fill()
    for (let j = 0; j < 60; j++) {
      const a = (j * Math.PI) / 30
      const tick = (r) => [0.5 + r * Math.sin(a), 0.5 - r * Math.cos(a)]
      line([tick(0.465), tick(j % 5 ? 0.433 : 0.4)], carbon, j % 5 ? 0.005 : 0.019)
      if (j % 5 === 0) ink(String(j / 5 || 12), ...tick(0.33), 0.097, carbon, mono, 0.173, 'center')
    }
    line(
      [
        [0.506, 0.525],
        [0.279, 0.348],
      ],
      carbon,
      0.037,
    )
    line(
      [
        [0.472, 0.521],
        [0.754, 0.218],
      ],
      carbon,
      0.019,
    )
    line(
      [
        [0.47, 0.414],
        [0.622, 0.89],
      ],
      red,
      0.01,
    )
  } else if (style === 'grid') {
    base('#375333')
    for (let j = 0; j < 21; j++) {
      box(j * 0.05, 0, 0.002, 1, '#9dbe80')
      box(0, j * 0.0714, 1, 0.003, '#9dbe80')
    }
  } else if (style === 'pin') {
    base(['#e2bf64', '#e68e79', '#8dc1ba'][Number(title) % 3])
    box(0.01, 0.01, 0.98, 0.14, '#43310013')
    for (let k = 0; k < 3; k++)
      line(
        Array.from({ length: 13 }, (_, j) => [0.1 + j * 0.061, 0.26 + k * 0.23 + 0.12 * rand()]),
        '#37464b',
        0.017,
      )
  } else if (style === 'vent') {
    base('#78847e')
    for (let j = 0; j < 20; j++) box(0.02 + j * 0.049, 0.1, 0.033, 0.8, '#283531')
  }
}
