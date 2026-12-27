import { freshToken } from '../room-protocol.js'
import { encodeTape } from './archive.js'
import { packageReplay } from './segments.js'
const prefix = 'east_backup_v1_'
export function download(blob, created) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = '东校回放-' + created.slice(0, 19).replace(/:/g, '-') + '.sysureplay'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
export function backupPanel(toast) {
  const panel = document.createElement('details')
  panel.id = 'replayHistory'
  panel.innerHTML =
    '<summary>服务器回放 · 24 小时内下载</summary><select aria-label="服务器回放"></select><button>下载已备份部分</button><small></small>'
  document.getElementById('partyHeader').after(panel)
  const select = panel.querySelector('select'),
    btn = panel.querySelector('button'),
    hint = panel.querySelector('small')
  function refresh() {
    const old = select.value
    select.replaceChildren()
    try {
      for (const name of Object.keys(localStorage).filter((k) => k.startsWith(prefix))) {
        const { created, until, count } = JSON.parse(localStorage.getItem(name))
        if (Date.now() >= until) {
          localStorage.removeItem(name)
          continue
        }
        select.add(
          new Option(
            new Date(created).toLocaleString() + ' · ' + count + ' 段',
            name.slice(prefix.length),
          ),
        )
      }
    } catch {}
    if ([...select.options].some((o) => o.value === old)) select.value = old
    panel.hidden = !select.length
  }
  refresh()
  panel.ontoggle = refresh
  btn.onclick = async () => {
    const key = select.value
    btn.disabled = true
    try {
      const { count, created } = JSON.parse(localStorage.getItem(prefix + key))
      const parts = []
      for (let i = 0; i < count; i++) {
        hint.textContent = ' 正在下载 ' + (i + 1) + ' / ' + count
        const res = await fetch('/api/replays', {
          cache: 'no-store',
          headers: { 'X-Replay-Key': key, 'X-Replay-Part': String(i) },
        })
        if (!res.ok) throw Error()
        parts.push(await res.blob())
      }
      download(await packageReplay(parts), created)
      hint.textContent = ' 已下载'
    } catch {
      hint.textContent = ' 下载失败，请检查网络或有效期'
    } finally {
      btn.disabled = false
    }
  }
  return (client, created, cloud) => {
    const key = freshToken(),
      parts = []
    const until = Date.now() + 86400000
    let count = 0,
      busy = false,
      closed = false,
      failed = false,
      local = false,
      unavailable = !cloud
    async function pump() {
      if (busy || unavailable || count === parts.length) return
      busy = true
      try {
        while (count < parts.length) {
          const body = await parts[count]
          if (!body) throw Error()
          const res = await client.uploadReplay(key, count, body)
          if (res.status === 501 || (res.status >= 400 && res.status < 500)) {
            unavailable = true
            toast('服务器备份受限，已转为仅本地，请在离开前导出回放')
            break
          }
          if (!res.ok) throw Error()
          count++
          failed = false
          try {
            localStorage.setItem(prefix + key, JSON.stringify({ created, until, count }))
            refresh()
          } catch {
            local = true
          }
        }
      } catch {
        if (!failed) toast('回放备份中断，保留本地记录')
        failed = true
        if (!closed) setTimeout(pump, 5000)
      } finally {
        busy = false
      }
    }
    return {
      parts,
      add(tape) {
        parts.push(encodeTape(tape).catch(() => null))
        pump()
      },
      async drain() {
        const target = parts.length
        const deadline = performance.now() + 5000
        while (count < target && !unavailable && performance.now() < deadline) {
          if (!busy) pump()
          await new Promise((resolve) => setTimeout(resolve, 100))
          if (failed && !busy) break
        }
        return count >= target && !local
      },
      close() {
        closed = true
      },
      status() {
        if (unavailable) return '仅本地'
        if (local) return '恢复凭证保存失败，请手动导出'
        if (failed) return '等待重传'
        return count ? '已备份 ' + count + ' 段' : '等待首次备份'
      },
    }
  }
}
