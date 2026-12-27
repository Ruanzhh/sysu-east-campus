// The SQLite replay index controls expiry. Only server-derived paths reach this adapter.
import { mkdir, readFile, writeFile, rm, rmdir } from 'node:fs/promises'
import { join } from 'node:path'
export function localReplays(root) {
  const memory = new Map()
  const name = (key) => join(root, key.slice(8))
  return {
    async get(key) {
      if (!root) return memory.get(key)
      try {
        return { body: await readFile(name(key)) }
      } catch (err) {
        if (err.code !== 'ENOENT') throw err
      }
    },
    async delete(keys) {
      if (!root) {
        for (const key of keys) memory.delete(key)
        return
      }
      for (const key of keys) await rm(name(key), { force: true })
      try {
        await rmdir(join(root, keys[0].split('/')[1]))
      } catch (err) {
        if (!['ENOENT', 'ENOTEMPTY'].includes(err.code)) throw err
      }
    },
    async put(key, body) {
      if (!root) {
        if (!memory.has(key)) memory.set(key, { body })
        return
      }
      await mkdir(join(root, key.split('/')[1]), { recursive: true, mode: 0o700 })
      try {
        await writeFile(name(key), Buffer.from(body), { flag: 'wx', mode: 0o600 })
      } catch (err) {
        if (err.code !== 'EEXIST') throw err
      }
    },
  }
}
