import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { build, createServer } from 'vite'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { svgrPlugin } from './index.mjs'

const svg = (color) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="${color}" d="M12 2h9v9z"/></svg>`

let root
let input
let output

const plugin = (options) => svgrPlugin({ input, output, ...options })
const read = (file) => fs.readFileSync(path.join(output, file), 'utf-8')

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'vite-svgr-'))
  input = path.join(root, 'icons')
  output = path.join(root, 'src/icons')
  fs.mkdirSync(input)
  fs.writeFileSync(path.join(input, 'arrow.svg'), svg('#ff0000'))
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  fs.rmSync(root, { recursive: true, force: true })
})

it('generates the components before the build resolves its modules', async () => {
  // The entry imports a file that exists only once the plugin has run.
  const entry = path.join(root, 'entry.ts')
  fs.writeFileSync(entry, "export * from './src/icons'\n")

  const [result] = await build({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [plugin({ variables: ['primaryColor'] })],
    build: {
      write: false,
      lib: { entry, formats: ['es'] },
      rolldownOptions: { external: [/^react/] },
    },
  })

  expect(result.output[0].exports).toEqual(['Arrow'])
  expect(read('Arrow.tsx')).toContain('primaryColor = "#ff0000"')
})

it('regenerates and reloads the page when an SVG is added, changed or removed', async () => {
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, ws: false },
    plugins: [plugin()],
  })
  try {
    const send = vi.spyOn(server.ws, 'send').mockImplementation(() => {})
    const reloads = () => send.mock.calls.filter(([message]) => message.type === 'full-reload').length
    const file = path.join(input, 'logo.svg')

    fs.writeFileSync(file, svg('#00ff00'))
    server.watcher.emit('add', file)
    await vi.waitFor(() => expect(read('Logo.tsx')).toContain('#00ff00'), 1000)
    await vi.waitFor(() => expect(reloads()).toBeGreaterThan(0), 1000)

    fs.rmSync(file)
    server.watcher.emit('unlink', file)
    await vi.waitFor(() => expect(fs.existsSync(path.join(output, 'Logo.tsx'))).toBe(false), 1000)
    await vi.waitFor(() => expect(read('index.ts')).not.toContain('Logo'), 1000)
  } finally {
    await server.close()
  }
})

it('runs the formatter given in the options', async () => {
  const script = path.join(root, 'format.mjs')
  fs.writeFileSync(
    script,
    "import fs from 'node:fs'\nfs.writeFileSync(`${process.argv[2]}/formatted`, '')\n",
  )

  const { buildStart } = plugin({ format: [process.execPath, script] })
  await buildStart.call({ meta: { watchMode: false } })

  expect(fs.existsSync(path.join(output, 'formatted'))).toBe(true)
})
