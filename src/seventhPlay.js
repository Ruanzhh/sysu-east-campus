import {
  CALL,
  LIGHT,
  SOUND,
  FOLD,
  PLAY,
  ROW,
  BOX,
  SYNC,
  END,
  playShadows,
  traceLight,
  inspectCuts,
  placeTag,
  correctRow,
  mixAligned,
} from './seventhRules.js'
import { button, controls, phone, optics, projection, deck, restoredTape } from './seventhProps.js'
import {
  table,
  boxPage,
  bookPage,
  shadowStage,
  seatPage,
  mixPage,
  stageCall,
  outcome,
} from './seventhObjects.js'
import { scraps } from './seventhScript.js'

export function workbench({ state: s, sfx, save, bump, show, move, tell, popup, sting }) {
  let line = 0,
    selected = 0,
    front = false,
    held = '',
    index = 0,
    reason = '',
    glow = false
  const undo = []
  function arrange(next) {
    if (next === s.seats) return
    if (undo.length === 32) undo.shift()
    undo.push(s.seats)
    s.seats = next
  }
  const cue = { step: 0, lamp: true, line: 1, time: 0 }
  const err = (text) => {
    sfx.play('error')
    tell(text)
  }
  const inspect = (details, title, body, labels) =>
    popup(title, '<p class="act-line">' + body + '</p>' + controls(labels), details)
  function contents(screen, from) {
    switch (screen) {
      case 'book':
        return bookPage(s, from)
      case 'desk':
        return table(s, held, glow)
      case 'phone':
        return phone(line)
      case 'box':
        return boxPage(s, index)
      case 'lens':
        return optics(s)
      case 'photo':
        return projection(front, !!(s.done & LIGHT))
      case 'tape':
        return deck(s, selected)
      case 'report':
        return restoredTape()
      case 'shade':
        return shadowStage(s, held)
      case 'seats':
        return seatPage(s)
      case 'mix':
        return mixPage(s)
      case 'cue':
        return stageCall(cue)
      case 'bow':
        return (
          '<section class="act-live"><p>【台下】空椅子之间，响起了掌声。</p>' +
          button('showEnd', '听谢幕后的声音', 'primary') +
          '</section>'
        )
      case 'echo':
      case 'curtain':
      case 'end':
        return outcome(screen, s, index, reason)
      case 'paper':
        return popup(
          '纸鸟的肚子里',
          '<p class="act-letter act-fold">' +
            scraps.bird +
            '</p>' +
            controls([['toDesk', '收起走台单', 'primary']]),
          '分机桌　/　透纸的字',
        )
      case 'reveal':
        return (
          '<section class="act-live"><div class="act-label">尾声　/　布幕后面</div><p>' +
          scraps.reveal +
          '</p>' +
          button('lookBack', '回头', 'primary') +
          '</section>'
        )
      case 'key':
        return inspect('七排　/　02 座', '椅垫下的钥匙', scraps.chair, [['back', '带上钥匙', 'primary']])
      case 'selector':
        return inspect('舞台　/　音轨校准', '广播与备带重合了', scraps.note + '\n\n' + scraps.rule, [
          ['back', '合上舞监本'],
          ['toStage', '上台前就位', 'primary'],
        ])
      case 'blank':
        return inspect(
          '录音机　 /　 伞下的雨',
          '空白带',
          s.rain === 1 ? '试音已经结束，只有伞下的雨滴一直没停。\n把空白带放进去吗？' : scraps.oldVoice,
          s.rain === 1
            ? [
                ['back', '放回去'],
                ['rec', '录下雨声', 'primary'],
              ]
            : [['back', '收好录音', 'primary']],
        )
      case 'lineup':
        return popup(
          '哪个声音留存？',
          '<p>卷盘没有停。你可以重听公演，或把带子翻到另一面。</p>' +
            controls([
              ['report', '重听公演'],
              ['record', '空白带 · 录雨', 'primary'],
            ]),
          '开盘机　 /　 四段原声',
        )
      case 'clue':
        return inspect('值班室　/　观察', '还没散场', reason, [['toDesk', '继续看桌面', 'primary']])
      case 'lightRule':
        return inspect('舞台边　/　守夜人', '灯上的字', scraps.rule, [['back', '留下这盏灯', 'primary']])
    }
    return ''
  }
  function setCue() {
    Object.assign(cue, { step: 0, line: 1, lamp: true, time: 0 })
    show('cue')
  }
  function start(screen) {
    held = ''
    glow = false
    if (screen === 'seats') undo.length = 0
    if (screen === 'lightRule') {
      s.lightRule = true
      sfx.play('page')
      save()
    }
    if (screen === 'lens' && s.done & LIGHT) {
      front = true
      return show('photo')
    }
    if (screen === 'tape' && s.done & SOUND) return show(s.rain === 1 ? 'lineup' : 'report')
    if (screen === 'mix' && s.done & SYNC) return show('selector')
    if (screen === 'cue') return setCue()
    if (screen === 'end') {
      index = 0
      return show('curtain')
    }
    show(screen)
  }
  function close(screen) {
    sfx.cut()
    if (['phone', 'paper', 'box', 'clue'].includes(screen)) show('desk')
    else if (screen === 'bow') show('curtain')
    else if (screen === 'curtain') show('end')
    else if (screen === 'reveal') lookBack()
    else show('')
  }
  function clue(t) {
    reason = t
    show('clue')
  }
  function spot(k) {
    if (k === 'line') {
      line = 0
      sfx.cut()
      sfx.play('receive')
      show('phone')
      sfx.say(scraps.call[0])
      return
    }
    if (k === 'shadow')
      return clue('一只纸手伸出了画框，指向台灯。指尖有浅浅的折痕，折法和桌上的纸鸟一样。')
    if (k === 'bird') {
      if (s.done & FOLD) return show('paper')
      s.paper = true
      held = 'paper'
      sfx.play('page')
      save()
      show('desk', true)
      tell('纸鸟拿在手里。纸里像是夹着一行小字，迎着光才看得清。')
      return
    }
    if (k === 'lamp') {
      if (s.done & FOLD) return show('paper')
      if (held !== 'paper') return err(s.paper ? '得先拿出纸鸟。' : '灯光穿过薄纸，墙上那只手动了一下。')
      sfx.play('page')
      s.paper = false
      held = ''
      bump(FOLD)
      show('paper')
      return
    }
    if (k === 'box') {
      if (!(s.done & BOX)) {
        if (held !== 'key') return err('匣盖锁住了。黄铜锁眼上刻着一圈水波纹。')
        held = ''
        bump(BOX)
        sfx.play('win')
      }
      index = 0
      show('box')
      return
    }
    if (k === 'umbrella') {
      if (!(s.done & BOX))
        return clue('伞骨给红绳绕了三圈。里面藏着一件小东西。红绳另一头压在匣盖里，硬扯会弄断。')
      if (!s.rain) {
        s.rain = 1
        save()
        held = ''
        show('desk')
        sfx.play('stamp')
        tell('伞里有一盘空白带。带上它，到开盘机旁再听一听。')
      } else if (s.rain === 1) clue('雨声还在。放空白带的口袋已经空了。')
      else clue(scraps.oldVoice)
    }
  }
  function slot(which) {
    if (s.slots & which) return tell('这个位置已经装好。')
    if ((which === 1 ? 'glass' : 'spool') !== held)
      return err(held ? '尺寸不对，试试另一件。' : '先点下方的随身物，再点槽位。')
    s.slots |= which
    held = ''
    save()
    sfx.play('stamp')
    show('shade', true)
  }
  function lookBack() {
    show('')
    move('row')
  }
  function echo(text) {
    s.loops = Math.min(999, s.loops + 1)
    reason = text
    save()
    sfx.cut()
    sting()
    sfx.play('phone')
    show('echo')
  }
  function tick(dt) {
    if (cue.step === 5) {
      cue.time += dt
      if (cue.time > 1.61) show('curtain')
      return
    }
    if (cue.step === 4) {
      cue.time += dt
      return
    }
    if (![1, 3].includes(cue.step)) return
    cue.time += dt
    if (cue.time < (cue.step === 1 ? 3.35 : 2.18)) return
    cue.step++
    cue.time = 0
    if (cue.step === 2) {
      sfx.play('stamp')
      sfx.say('执行！')
    } else sfx.play('bell')
    show('cue', true)
  }
  function respond(k) {
    if (k === 'switchLine') {
      if (cue.step >= 3) return tell('现场正在收声，不能切换。')
      cue.line = 3 - cue.line
      sfx.play('tick')
    }
    if (k === 'lampSwitch') {
      cue.lamp = !cue.lamp
      if (!cue.lamp) return echo('灯熄得太早。还没离场的人找不到回来的路。')
    }
    if (k === 'standby' && cue.step === 0) {
      cue.step = 1
      cue.time = 0
      sfx.play('receive')
      sfx.say('最后一位，拟音，沈禾。音控，预备。')
    }
    if (k === 'waitCue') {
      cue.time = 5
      return tick(0)
    }
    if (k === 'push') {
      if (cue.step < 2) return echo('舞监还没喊执行，你就推了声。和那一年一样。')
      if (cue.line === 2) return echo('干燥的录音里，纸页又翻了一次。那不是她今晚的回答。')
      if (cue.step === 2) {
        cue.step = 3
        cue.time = 0
        sfx.cut()
        sfx.play('bell')
      }
    }
    if (k === 'curtain') {
      if (cue.step !== 4) return echo('幕布落下去时，铃声还没响完。')
      s.unlocked = true
      bump(END)
      sfx.stop()
      sfx.play('door')
      sfx.play('music')
      index = 0
      cue.step = 5
      cue.time = 0
      return show('bow')
    }
    show('cue', true)
  }
  function action(k, screen) {
    if (k === 'toDesk') {
      sfx.cut()
      return show('desk')
    }
    if (k === 'closeBox') return show('')
    if (k.startsWith('item-')) {
      if (k === 'item-slip') return tell('七排 01 座　·　周渡（舟）\n点夹页可以翻看这张票。')
      held = held === k.slice(5) ? '' : k.slice(5)
      sfx.play('tick')
      return show(screen, true)
    }
    if (k === 'glow') {
      glow = !glow
      return show('desk', true)
    }
    if (k.startsWith('spot-')) return spot(k.slice(5))
    if (k.startsWith('page-')) {
      index = Number(k.slice(5))
      sfx.play('page')
      return show('box')
    }
    if (k === 'hang') {
      sfx.cut()
      bump(CALL)
      show('desk')
      sting()
      return
    }
    if (screen === 'phone') {
      if (k === 'lastLine') line--
      if (k === 'nextLine') line++
      sfx.cut()
      sfx.play(line === scraps.call.length - 1 ? 'phone' : 'receive')
      sfx.say(scraps.call[line])
      return show('phone', true)
    }
    if (screen === 'lens') {
      if (k === 'develop') {
        const { ok, exit } = traceLight(s.mask)
        if (!ok)
          return err(exit ? '片窗有光，但还有暗着的铜环。' : '片窗里没有光。循着亮线看看最后一面镜子。')
        front = false
        sfx.play('win')
        return show('photo')
      }
      if (k === 'resetLight') s.mask = 89
      if (k.startsWith('mirror-')) s.mask ^= 1 << Number(k.slice(7))
      sfx.play(traceLight(s.mask).ok ? 'win' : 'turn')
      save()
      return show('lens', true)
    }
    if (k === 'flipFilm') {
      front = !front
      sfx.play('page')
      return show('photo', true)
    }
    if (k === 'keepPhoto') {
      if (!front) return err('底片上的号码是反的。先翻到正面，片边刻了字。')
      bump(LIGHT)
      sfx.play('stamp')
      show('')
      return tell('收下透影片。已把片边刻字抄进夹页。')
    }
    if (k === 'report') return show('report')
    if (k === 'record') return show('blank')
    if (k === 'rec' && s.rain === 1) {
      s.rain = 2
      save()
      sfx.play('strip', 2)
      return show('blank')
    }
    if (screen === 'tape') {
      if (k.startsWith('cut-')) {
        selected = Number(k.slice(4))
        sfx.cut()
        sfx.play('strip', selected)
      }
      if (k === 'addCut' && !s.strip.includes(selected) && s.strip.length < 4) {
        s.strip.push(selected)
        sfx.play('stamp')
      }
      if (k.startsWith('remove-')) {
        s.strip.splice(Number(k.slice(7)), 1)
        sfx.play('tick')
      }
      if (k === 'splice') {
        if (s.strip.length !== 4) return err('留声带一共断成四段，还有空位。')
        const problem = inspectCuts(s.strip)
        if (problem) return err(problem)
        sfx.cut()
        sfx.play('win')
        bump(SOUND)
        return show('report')
      }
      save()
      return show('tape', true)
    }
    if (k === 'leftSocket' || k === 'rightSocket') return slot(k === 'leftSocket' ? 1 : 2)
    if (k.startsWith('prevPole-') || k.startsWith('nextPole-')) {
      const i = Number(k.slice(-1))
      s.poles[i] = (s.poles[i] + (k.startsWith('next') ? 1 : 4)) % 5
      sfx.play('turn')
      save()
      return show('shade', true)
    }
    if (k === 'perform') {
      if (!(s.done & FOLD)) return err('缺了走台单。林泽把它折成纸鸟，放在了分机桌上。')
      if (s.slots !== 3 || !playShadows(s.poles))
        return err('三道影子在幕上打架。检查走台单、片边刻痕和卷尾，分清谁在灯后。')
      bump(PLAY)
      sfx.cut()
      sfx.play('unfold')
      sting()
      return show('reveal')
    }
    if (k === 'lookBack') return lookBack()
    if (screen === 'seats') {
      if (k === 'seat') {
        if (!correctRow(s.seats))
          return err(
            s.seats.length < 5 || s.seats.includes('_')
              ? '还有名牌没挂上。'
              : '椅垫纹丝不动。再看一眼票根、试片的正面和月的站位。',
          )
        bump(ROW)
        sfx.play('chair')
        return show('key')
      }
      if (k === 'undoSeat') s.seats = undo.pop() ?? s.seats.slice(0, -1).replace(/_+$/, '')
      if (k.startsWith('tag-')) arrange(placeTag(s.seats, k.slice(4)))
      if (k.startsWith('chair-')) {
        const i = Number(k.slice(6))
        if (!s.seats[i] || s.seats[i] === '_')
          return tell('把名牌拖到椅背上。也可以点名牌，按座号依次挂好。')
        arrange(placeTag(s.seats, '_', i))
      }
      sfx.play('stamp')
      save()
      return show('seats', true)
    }
    if (screen === 'mix') {
      if (k.startsWith('line-')) {
        if (!mixAligned(s.offset)) return err('两列声音没有重合。把纸响、咳嗽和答到在竖向一一对齐。')
        if (k !== 'line-1') return err('送出了下午的答到。她的便条说，今晚要用什么方式？')
        sfx.cut()
        sfx.play('win')
        bump(SYNC)
        return show('selector')
      }
      if (k.startsWith('solo-')) {
        const i = Number(k.slice(5))
        sfx.cut()
        sfx.play('strip', [0, 3, 1][i])
        return tell(
          [
            '广播　·　雨，翻页，咳嗽，“到”。',
            '现场　·　执行，听见摇铃。',
            '备带　·　翻页，咳嗽，“到”。没有雨。',
          ][i],
        )
      }
      if (k === 'earlier' || k === 'later') {
        s.offset = Math.min(6, Math.max(0, s.offset + (k === 'earlier' ? -1 : 1)))
        save()
        sfx.play('tick')
        return show('mix', true)
      }
    }
    if (k === 'toStage') {
      show('')
      return move('stage', setCue)
    }
    if (k === 'retry') {
      sfx.cut()
      return setCue()
    }
    if (k === 'showEnd') return show('curtain')
    if (screen === 'cue') return respond(k)
    if (screen === 'curtain') {
      if (k === 'nextEnd') index++
      if (k === 'lastEnd') index--
      if (index === 4) return show('end')
      if (index === 2) sfx.play('bell')
      sfx.say(scraps.ending[index])
      return show('curtain', true)
    }
  }
  function drop(source, dest) {
    if (source.startsWith('pole-')) {
      s.poles[Number(source.slice(5))] = dest
      sfx.play('turn')
      save()
      return show('shade', true)
    }
    if (dest.startsWith('chair-')) {
      const tag = source.startsWith('tag-') ? source.slice(4) : s.seats[Number(source.slice(6))]
      arrange(placeTag(s.seats, tag, Number(dest.slice(6))))
      sfx.play('stamp')
      save()
      return show('seats', true)
    }
    if (source === 'spot-bird') {
      if (s.done & FOLD) return show('paper')
      s.paper = true
      held = 'paper'
      save()
    } else if (source.startsWith('item-')) held = source.slice(5)
    else return
    if (dest === 'leftSocket' || dest === 'rightSocket') return slot(dest === 'leftSocket' ? 1 : 2)
    if (dest.startsWith('spot-')) return spot(dest.slice(5))
  }
  return { start, action, contents, close, tick, cue, drop }
}
