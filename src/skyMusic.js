import { $ } from './engine.js'
import lovesMeNot from './sky-music/loves-me-not.mp3'
import lastManStanding from './sky-music/last-man-standing.mp3'

// Stream one song at a time. A few minutes of decoded stereo PCM would otherwise
// compete with the track's textures on mobile. Files never go into a room packet.
export function skyMusic(ui, audio, unlock) {
  const songs = [
    { title: 'Loves Me Not · t.A.T.u.', src: lovesMeNot, files: [], index: 0 },
    { title: 'Last Man Standing · Bon Jovi', src: lastManStanding, files: [], index: 0 },
  ]
  const dialog = $('skyMusic')
  const player = $('skyPlayer')
  const slider = $('skyVolume')
  const picker = $('skySongFiles')
  const prefs = 'east_sky_volume'
  let volume = 50
  try {
    const saved = Number(localStorage.getItem(prefs) ?? volume)
    if (Number.isInteger(saved) && saved >= 0 && saved <= 100) volume = saved
  } catch {}
  let previous = volume || 50
  let phase = '',
    paused = false,
    countdown = false,
    selected = 0
  let current, objectURL, gain

  function draw() {
    const list = songs[selected]
    const file = list.files[list.index]
    $('skyMenuSong').setAttribute('aria-pressed', String(selected === 0))
    $('skyRaceSong').setAttribute('aria-pressed', String(selected === 1))
    $('skySongName').textContent = file ? file.name.replace(/\.[^.]+$/, '') : list.title
    $('skyTrackSource').textContent = file
      ? '本地歌单  ' + (list.index + 1) + ' / ' + list.files.length
      : '默认配乐'
    $('skySongNext').hidden = list.files.length < 2
    $('skyResetSong').disabled = !file
    $('skyMusicMute').textContent = volume ? '静音' : '取消静音'
    $('skyVolumeLevel').value = volume + '%'
    slider.value = volume
    ui.classList.toggle('music-muted', !volume)
    $('skyMusicNote').textContent = list.notice || '可多选，按顺序循环。所选文件只在本页播放，不上传。'
  }

  function unload() {
    player.pause()
    player.removeAttribute('src')
    player.load()
    if (objectURL) URL.revokeObjectURL(objectURL)
    current = objectURL = null
  }

  function sync() {
    const list = songs[selected]
    const file = list.files[list.index]
    if (current && current !== (file || list)) unload()
    const ctx = phase && !document.hidden && audio()
    if (!ctx || !volume || (paused && !dialog.open)) {
      player.pause()
      return
    }
    if (!gain) {
      gain = ctx.createGain()
      gain.gain.value = 0
      ctx.createMediaElementSource(player).connect(gain).connect(ctx.destination)
    }
    if (!current) {
      current = file || list
      // esbuild marks embedded MP3s as octet-stream. HTML audio needs the media type.
      player.src = file
        ? (objectURL = URL.createObjectURL(file))
        : list.src.replace(/^data:application\/octet-stream;/, 'data:audio/mpeg;')
      player.loop = list.files.length < 2
      gain.gain.value = 0
    }
    // Leave headroom for the start signal, engine and item warnings.
    const level = countdown && !dialog.open ? 0.18 : file ? 0.5 : 0.86
    gain.gain.setTargetAtTime((volume / 100) * level, ctx.currentTime, 0.07)
    if (player.paused && !player.error) {
      player.play().catch((e) => {
        // Browsers may require another gesture when opening a direct race link.
        if (e.name === 'NotAllowedError' && dialog.open)
          $('skyMusicNote').textContent = '点一下歌曲或音量即可播放。'
      })
    }
  }

  function changeFiles(files, message = '') {
    const list = songs[selected]
    list.files = files
    list.index = 0
    list.notice = message
    draw()
    sync()
  }

  function next() {
    const list = songs[selected]
    if (list.files.length < 2) return
    list.index = (list.index + 1) % list.files.length
    draw()
    sync()
  }

  function setVolume(value) {
    if (volume && !value) previous = volume
    volume = value
    try {
      localStorage.setItem(prefs, String(volume))
    } catch {}
    draw()
    sync()
  }

  function scene(value) {
    phase = value
    paused = false
    countdown = phase === 'race'
    if (dialog.open) dialog.close()
    selected = Number(countdown)
    if (!phase) return unload()
    sync()
  }

  function activate() {
    if (!phase || !volume) return
    unlock()
    if (player.paused) sync()
  }

  player.onended = next
  player.onerror = () => {
    if (!current || !player.error) return
    const list = songs[selected]
    if (objectURL) {
      const rest = list.files.filter((file) => file !== current)
      changeFiles(rest, rest.length ? '已跳过无法播放的文件。' : '文件无法播放，已恢复默认配乐。')
    } else {
      list.notice = '未能加载配乐，可以选择本地歌曲。'
      draw()
    }
  }
  for (const button of ui.querySelectorAll('.sky-music-open')) {
    button.onclick = () => {
      dialog.showModal()
      draw()
      if (!unlock()) $('skyMusicNote').textContent = '游戏已静音。请先在校园暂停菜单开启游戏音效。'
      sync()
    }
  }
  $('skyMusicClose').onclick = () => dialog.close()
  dialog.onclose = () => {
    selected = Number(phase === 'race')
    sync()
  }
  for (const [index, id] of ['skyMenuSong', 'skyRaceSong'].entries()) {
    $(id).onclick = () => {
      selected = index
      draw()
      sync()
    }
  }
  $('skyMusicMute').onclick = () => setVolume(volume ? 0 : previous)
  slider.oninput = () => setVolume(slider.valueAsNumber)
  $('skySongNext').onclick = next
  $('skyResetSong').onclick = () => changeFiles([])
  $('skyChooseSong').onclick = () => picker.click()
  picker.onchange = () => {
    const files = Array.from(picker.files)
    picker.value = ''
    if (dialog.open && files.length) changeFiles(files)
  }
  ui.addEventListener('click', activate, true)
  window.addEventListener('focus', sync)
  document.addEventListener('visibilitychange', sync)
  draw()

  return {
    scene,
    blur: () => player.pause(),
    pause(value) {
      paused = value
      sync()
    },
    go() {
      countdown = false
      sync()
    },
    get editing() {
      return dialog.open
    },
  }
}
