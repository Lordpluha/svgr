import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { glob } from 'glob'
import { assertUniqueNames } from '../utils/naming.mjs'
import { convertSvgToComponent, generateIndexFile } from './converter.mjs'

export const CACHE_FILE = '.svgr-cache.json'

const { version } = JSON.parse(
  fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf-8'),
)

const contains = (parent, child) => {
  const relative = path.relative(parent, child)
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

/**
 * Removes the output directory
 */
async function cleanOutputDir(inputDir, outputDir) {
  // Cleaning deletes the whole directory: a typo such as `-o .` must not delete the project.
  if (contains(outputDir, inputDir) || contains(outputDir, process.cwd())) {
    throw new Error(
      `Refusing to clean ${outputDir}: it contains the SVG sources or the working directory`,
    )
  }

  try {
    await fs.promises.rm(outputDir, { recursive: true, force: true })
  } catch (_error) {
    // The directory may not exist
  }
}

/**
 * Hash of everything that decides the output. Paths are relative, so the hash is the same in every
 * checkout, and sorted, so it does not depend on the order in which glob walked the file system.
 * The colour variable names are not sorted: their order decides which colour each one is bound to.
 */
async function hashSource(inputDir, svgFiles, colorVarNames, format) {
  const hash = createHash('sha256')
  // The version, because another version may generate other code from the same SVG.
  hash.update(JSON.stringify([version, colorVarNames, format]))
  const files = svgFiles.map((file) => [
    path.relative(inputDir, file).split(path.sep).join('/'),
    file,
  ])
  for (const [name, file] of files.sort(([a], [b]) => (a < b ? -1 : 1))) {
    const content = await fs.promises.readFile(file)
    hash.update(JSON.stringify([name, content.length]))
    hash.update(content)
  }
  return hash.digest('hex')
}

async function readCachedHash(outputDir) {
  try {
    const raw = await fs.promises.readFile(path.join(outputDir, CACHE_FILE), 'utf-8')
    return JSON.parse(raw).hash
  } catch (_error) {
    return null
  }
}

async function writeCachedHash(outputDir, hash) {
  const payload = { hash, generatedAt: new Date().toISOString() }
  await fs.promises.writeFile(
    path.join(outputDir, CACHE_FILE),
    `${JSON.stringify(payload, null, 2)}\n`,
    'utf-8',
  )
}

/**
 * Processes every SVG file of a directory
 */
export async function processSvgFiles(inputDir, outputDir, options = {}) {
  const { clean = true, verbose = false, colorVarNames = [], format = null } = options

  // Look for the files before the cache check and before the clean-up: the first needs them to hash,
  // and a cache hit must leave the output untouched.
  const svgFiles = await glob('**/*.svg', {
    cwd: inputDir,
    absolute: true,
  })

  if (svgFiles.length === 0) {
    console.log(`⚠️  No SVG files found in ${inputDir}`)
    return
  }

  assertUniqueNames(svgFiles)

  const sourceHash = await hashSource(inputDir, svgFiles, colorVarNames, format)
  const cachedHash = await readCachedHash(outputDir)

  if (cachedHash === sourceHash) {
    if (verbose) {
      console.log(`⚡ Icons unchanged (${sourceHash.slice(0, 8)}) — skipping regeneration`)
    }
    return
  }

  if (clean) {
    await cleanOutputDir(inputDir, outputDir)
  }

  if (verbose) {
    console.log(`📦 Found ${svgFiles.length} SVG files`)
    if (colorVarNames.length > 0) {
      console.log(`🎨 Color variables: ${colorVarNames.join(', ')}`)
    }
  }

  // Convert every SVG file
  const components = []
  for (const svgPath of svgFiles) {
    const component = await convertSvgToComponent(svgPath, outputDir, colorVarNames)
    components.push(component)

    if (verbose) {
      const colorType = component.isMonochrome ? 'monochrome' : 'multicolor'
      console.log(`✓ ${component.componentName} (${colorType})`)
    }
  }

  // Generate the index file
  await generateIndexFile(components, outputDir)

  if (format) {
    const [command, ...args] = format
    if (verbose) {
      console.log(`🔧 Formatting generated files with ${command}...`)
    }
    try {
      // Not a shell string: the output directory is an argument of its own, so no shell parses it.
      execFileSync(command, [...args, outputDir], { stdio: verbose ? 'inherit' : 'pipe' })
    } catch (error) {
      console.warn(`⚠️  Formatting failed, the files are left as generated: ${error.message}`)
    }
  }

  await writeCachedHash(outputDir, sourceHash)

  console.log(`✅ Generated ${components.length} components in ${outputDir}`)
}
