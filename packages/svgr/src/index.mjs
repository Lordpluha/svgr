import { pathToFileURL } from 'node:url'
import { runCli } from './cli.mjs'

export { processSvgFiles } from './core/processor.mjs'
export { build } from './modes/build.mjs'
export { dev } from './modes/dev.mjs'
export { resolvePath } from './utils/resolve-path.mjs'

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void runCli()
}
