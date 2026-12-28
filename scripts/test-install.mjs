// Installs the packed packages into a clean project with every package manager, converts icons and builds a library.
// Usage: node scripts/test-install.mjs [npm pnpm yarn yarn-classic bun]
// Everything except @lordpluha/* comes from the public registry.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const root = join(import.meta.dirname, '..')
const work = await mkdtemp(join(tmpdir(), 'svgr-install-'))

/** A scoped registry, as in .npmrc for GitHub Packages. Yarn Berry has its own file. */
const npmrc = (registry) => ({ '.npmrc': `@lordpluha:registry=${registry}\n` })
const MANAGERS = {
  npm: { command: ['npm', 'install', '--no-audit', '--no-fund'], files: npmrc },
  pnpm: { command: ['npx', '-y', 'pnpm@latest', 'install', '--ignore-scripts'], files: npmrc },
  yarn: {
    command: ['npx', '-y', '@yarnpkg/cli-dist@latest', 'install'],
    // Yarn holds back fresh versions of packages that are not approved.
    // It defaults to Plug'n'Play, which gives the strictest check of declared dependencies.
    files: (registry) => ({
      '.yarnrc.yml': `npmScopes:\n  lordpluha:\n    npmRegistryServer: "${registry}"\nunsafeHttpWhitelist: ["localhost"]\nenableTelemetry: false\nenableImmutableInstalls: false\nenableGlobalCache: false\nnpmPreapprovedPackages: ["@lordpluha/*"]\n`,
      'yarn.lock': '',
    }),
    node: ['npx', '-y', '@yarnpkg/cli-dist@latest', 'node'],
  },
  'yarn-classic': { command: ['npx', '-y', 'yarn@1', 'install', '--ignore-scripts', '--ignore-engines'], files: npmrc },
  bun: { command: ['npx', '-y', 'bun@latest', 'install'], files: npmrc },
}

async function pack() {
  const packages = {}
  for (const directory of await readdir(join(root, 'packages'))) {
    const cwd = join(root, 'packages', directory)
    // pnpm replaces `workspace:*` with real versions, as it does when it publishes.
    const { stdout } = await run('pnpm', ['pack', '--json', '--pack-destination', work], { cwd })
    const file = JSON.parse(stdout).filename.split('/').pop()
    const { stdout: text } = await run('tar', ['-xzOf', join(work, file), 'package/package.json'])
    packages[JSON.parse(text).name] = { manifest: JSON.parse(text), file }
  }
  return packages
}

async function serve(packages) {
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(request.url.slice(1).split('?')[0])
    const packed = Object.values(packages).find(({ file }) => path === `-/${file}`)
    if (packed) return response.end(await readFile(join(work, packed.file)))
    const item = packages[path]
    if (!item) return response.writeHead(404).end('{}')
    const content = await readFile(join(work, item.file))
    const { version } = item.manifest
    const dist = {
      tarball: `http://localhost:${server.address().port}/-/${item.file}`,
      integrity: `sha512-${createHash('sha512').update(content).digest('base64')}`,
      shasum: createHash('sha1').update(content).digest('hex'),
    }
    response.setHeader('content-type', 'application/json')
    response.end(
      JSON.stringify({ name: path, 'dist-tags': { latest: version }, versions: { [version]: { ...item.manifest, dist } } }),
    )
  })
  await new Promise((resolve) => server.listen(0, resolve))
  return server
}

const PROJECT = {
  'icons/check.svg': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#fff" d="M1 1h9v9z"/></svg>',
  'icons/my-logo.svg':
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#ff0000" d="M1 1h9v9z"/><path fill="#00ff00" d="M12 2h9v9z"/></svg>',
  'entry.ts': `export * from './generated'
`,
  'vite.config.ts': `import { processSvgFiles, type SvgrOptions } from '@lordpluha/svgr'
import { build } from '@lordpluha/svgr/build'
import { svgrPlugin } from '@lordpluha/vite-svgr'
import { defineConfig } from 'vite'
export const types: [typeof build, typeof processSvgFiles, SvgrOptions] = [build, processSvgFiles, {}]
export default defineConfig({
  plugins: [svgrPlugin({ input: 'icons', output: 'generated', variables: ['primaryColor'] })],
  build: { lib: { entry: 'entry.ts', formats: ['es'] }, rolldownOptions: { external: [/^react/] } },
})
`,
  // One process for all steps, because Plug'n'Play replaces Node's resolution.
  'check.js': `import { readFileSync } from 'node:fs'
import { runCli } from '@lordpluha/svgr/cli'
import ts from 'typescript'
import { build } from 'vite'
process.argv = ['node', 'react-svgr', 'build', '-i', 'icons', '-o', 'cli']
await runCli()
if (!readFileSync('cli/Check.tsx', 'utf8').includes('fill="currentColor"')) throw new Error('unexpected output of the CLI')
const result = await build({ logLevel: 'warn', build: { write: false } })
const exported = result[0].output[0].exports.sort().join()
if (exported !== 'Check,MyLogo') throw new Error('unexpected exports: ' + exported)
// TypeScript does not understand Plug'n'Play.
if (!process.versions.pnp) {
  const options = { strict: true, noEmit: true, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX, types: ['node'], skipLibCheck: true }
  const errors = ts.getPreEmitDiagnostics(ts.createProgram(['entry.ts', 'vite.config.ts'], options))
  if (errors.length) throw new Error(errors.map((error) => ts.flattenDiagnosticMessageText(error.messageText, ' ')).join())
}
`,
}

async function check(name, registry, packages) {
  const { command, files, node = ['node'] } = MANAGERS[name]
  const cwd = join(work, name)
  await mkdir(join(cwd, 'icons'), { recursive: true })
  const manifest = {
    name: 'install-test',
    private: true,
    type: 'module',
    dependencies: {
      ...Object.fromEntries(Object.entries(packages).map(([item, { manifest }]) => [item, manifest.version])),
      '@types/node': '^26.6.12',
      '@types/react': '^19.0.0',
      react: '^19.3.1',
      typescript: '^6.0.3',
      vite: '^8.4.6',
    },
  }
  for (const [file, content] of Object.entries({ ...PROJECT, 'package.json': JSON.stringify(manifest), ...files(registry) }))
    await writeFile(join(cwd, file), content)
  // setup-node's .npmrc refers to the token, and Yarn 1 refuses to start without it.
  const env = { ...process.env, COREPACK_ENABLE_STRICT: '0', CI: '', NODE_AUTH_TOKEN: 'unused' }
  await run(command[0], command.slice(1), { cwd, env, maxBuffer: 1e8 })
  await run(node[0], [...node.slice(1), 'check.js'], { cwd, env, maxBuffer: 1e8 })
}

const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(MANAGERS)
const packages = await pack()
const server = await serve(packages)
const results = await Promise.all(
  names.map(async (name) => {
    try {
      await check(name, `http://localhost:${server.address().port}/`, packages)
      console.log(`ok    ${name}`)
      return true
    } catch (error) {
      console.log(`FAIL  ${name}\n${error.stdout ?? ''}${error.stderr ?? error.stack}`)
      return false
    }
  }),
)
server.close()
// Set KEEP=1 to look at the projects afterwards.
if (process.env.KEEP) console.log(work)
else await rm(work, { recursive: true, force: true })
process.exitCode = results.every(Boolean) ? 0 : 1
