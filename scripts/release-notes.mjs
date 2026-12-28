// Prints the changelog entries of one version for every package.
import { existsSync, readdirSync, readFileSync } from 'node:fs'

const version = process.argv[2]
if (!version) throw new Error('Usage: release-notes.mjs <version>')

console.log('## Changelog\n')
for (const dir of readdirSync('packages').sort()) {
  const file = `packages/${dir}/CHANGELOG.md`
  if (!existsSync(file)) continue
  const { name } = JSON.parse(readFileSync(`packages/${dir}/package.json`, 'utf8'))
  const entry = readFileSync(file, 'utf8')
    .split(/^## /m)
    .find((section) => section.startsWith(`${version}\n`))
  if (entry) console.log(`### ${name}@${version}\n${entry.slice(version.length).trimEnd()}\n`)
}
