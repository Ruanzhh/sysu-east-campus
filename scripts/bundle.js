import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
const read = (file) => readFile(file, 'utf8')
export const options = {
  bundle: true,
  target: 'es2022',
  loader: { '.webp': 'dataurl', '.jpg': 'dataurl' },
  define: { __SIMULATION_TEST__: 'false', __ROOMS__: 'false' },
}

export async function offlineHtml({ test = false, online = false, tourAssets } = {}) {
  const [shell, license, entry] = await Promise.all([
    read('src/index.html'),
    read('node_modules/three/LICENSE'),
    read('src/main.js'),
  ])
  // Test-only scenarios share the simulation's scope without exposing a public debug API.
  const source = test ? entry + '\n' + (await read('test/scenarios.js')) : entry
  const result = await build({
    ...options,
    // The public Worker serves these five illustrations as lazy static assets.
    // Offline exports and in-memory previews stay entirely self-contained.
    ...(tourAssets && {
      outdir: tourAssets,
      publicPath: '/',
      assetNames: 'east-tour/[name]-[hash]',
      plugins: [
        {
          name: 'tour-images',
          setup(ctx) {
            ctx.onLoad(
              { filter: /games[\\/]east-tour[\\/]assets[\\/][^\\/]+\.webp$/ },
              async ({ path }) => ({ contents: await readFile(path), loader: 'file' }),
            )
          },
        },
      ],
    }),
    stdin: { contents: source, resolveDir: 'src', sourcefile: 'main.js' },
    define: { __SIMULATION_TEST__: String(test), __ROOMS__: String(online) },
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
