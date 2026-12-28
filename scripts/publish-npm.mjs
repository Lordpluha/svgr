// Publishes the packages to npmjs.com. Versions that are already there are skipped, so it can be repeated.
// Locally: `node scripts/publish-npm.mjs` asks for the second factor. `--dry-run` publishes nothing.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const REGISTRY = 'https://registry.npmjs.org/'
const dryRun = process.argv.includes('--dry-run')
const work = mkdtempSync(join(tmpdir(), 'svgr-npm-'))

const packages = readdirSync('packages').map((folder) => {
  const directory = join('packages', folder)
  return { directory, ...JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')) }
})
// Dependencies first: whoever installs in between must find them.
packages.sort((a, b) => Number(b.name === '@lordpluha/svgr') - Number(a.name === '@lordpluha/svgr'))

try {
  for (const { directory, name, version } of packages) {
    const response = await fetch(REGISTRY + encodeURIComponent(name))
    if (!response.ok && response.status !== 404) throw new Error(`${name}: npmjs.com answered ${response.status}`)
    const published = response.ok ? (await response.json()).versions : undefined
    if (published?.[version]) {
      console.log(`${name}@${version} is already published`)
      continue
    }
    if (!published && process.env.CI && !dryRun) {
      // npm lets a workflow publish only packages that exist and name it as their trusted publisher.
      console.log(`::warning::${name} is not on npmjs.com yet. A person has to publish its first version, see docs/releasing.md`)
      continue
    }
    // pnpm replaces the `workspace:` versions, npm knows how to sign in as a trusted publisher.
    const [file] = JSON.parse(`[${execFileSync('pnpm', ['pack', '--json', '--pack-destination', work], { cwd: directory, encoding: 'utf8' })}]`)
    // Explicit, because `publishConfig` and .npmrc point to GitHub Packages.
    const options = [`--registry=${REGISTRY}`, `--@lordpluha:registry=${REGISTRY}`, '--access=public', ...(dryRun ? ['--dry-run'] : [])]
    execFileSync('npm', ['publish', file.filename, ...options], { stdio: 'inherit' })
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}
