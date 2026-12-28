// The packages are versioned as one group. The root carries the same version, which names the release.
import { readFileSync, writeFileSync } from 'node:fs'

const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const root = read('package.json')
root.version = read('packages/svgr/package.json').version
writeFileSync('package.json', `${JSON.stringify(root, null, 2)}\n`)
