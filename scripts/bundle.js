import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { createHash } from 'node:crypto'
const read = (file) => readFile(file, 'utf8')
export const options = {
  bundle: true,
  target: 'es2022',
  loader: { '.mp3': 'dataurl', '.webp': 'dataurl', '.jpg': 'dataurl' },
  define: { __SIMULATION_TEST__: 'false', __ROOMS__: 'false' },
}

export async function offlineHtml({ replay = false, test = false, online = false, tourAssets } = {}) {
  const [shell, license, entry] = await Promise.all([
    read('src/index.html'),
    read('node_modules/three/LICENSE'),
    read('src/main.js'),
  ])
  // Test-only scenarios share the simulation's scope without exposing a public debug API.
  const source = test ? entry + '\n' + (await read('test/scenarios.js')) : entry
  const result = await build({
    ...options,
    // Serve music, illustrations and the library finish maps separately from the public Worker.
    // Offline exports and in-memory previews stay entirely self-contained.
    ...(tourAssets && {
      outdir: tourAssets,
      publicPath: '/',
      assetNames: 'east-tour/[name]-[hash]',
      plugins: [
        {
          name: 'campus-assets',
          setup(ctx) {
            ctx.onLoad(
              { filter: /\.mp3$|[\\/]afterHours[\\/]surfaces[\\/][^\\/]+\.webp$/ },
              async ({ path }) => {
                const data = await readFile(path)
                const key = createHash('sha256').update(data).digest('hex').slice(0, 16)
                const sound = path.endsWith('.mp3')
                const directory = sound ? '/night-music' : '/library-surfaces'
                const file = directory + '/' + key + (sound ? '.mp3' : '.webp')
                await mkdir(tourAssets + directory, { recursive: true })
                await writeFile(tourAssets + file, data)
                return { contents: file, loader: 'text' }
              },
            )
            ctx.onLoad({ filter: /结局预览\.html$/ }, async ({ path }) => {
              const folder = tourAssets + '/night-music'
              await mkdir(folder, { recursive: true })
              const writes = []
              const contents = (await read(path)).replace(
                /(<script type="audio\/mpeg" id="score-\d+")>([A-Za-z0-9+/=]+)<\/script>/g,
                (_, tag, encoded) => {
                  const data = Buffer.from(encoded, 'base64')
                  const file = createHash('sha256').update(data).digest('hex').slice(0, 16) + '.mp3'
                  writes.push(writeFile(folder + '/' + file, data))
                  return tag + ' data-src="/night-music/' + file + '"></script>'
                },
              )
              await Promise.all(writes)
              return { contents, loader: 'text' }
            })
            ctx.onLoad(
              { filter: /games[\\/]east-tour[\\/]assets[\\/][^\\/]+\.webp$/ },
              async ({ path }) => ({ contents: await readFile(path), loader: 'file' }),
            )
          },
        },
      ],
    }),
    stdin: { contents: source, resolveDir: 'src', sourcefile: 'main.js' },
    define: { __REPLAY__: String(replay), __SIMULATION_TEST__: String(test), __ROOMS__: String(online) },
    legalComments: 'none',
    minify: !test,
    write: false,
  })
  if (tourAssets) {
    for (const file of result.outputFiles.filter((f) => f.path.endsWith('.webp'))) {
      await mkdir(dirname(file.path), { recursive: true })
      await writeFile(file.path, file.contents)
    }
  }
  const js = result.outputFiles
    .find((f) => !f.path.endsWith('.webp'))
    .text.replace(/<\/script/gi, '<\\/script')
  const tag = '<script src="game.js"></script>'
  if (!shell.includes(tag)) throw Error('找不到 game.js 入口')
  return shell.replace(tag, () => '<script>/*' + license + '*/\n' + js + '</script>')
}
