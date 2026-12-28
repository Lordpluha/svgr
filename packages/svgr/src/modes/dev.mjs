import fs from 'node:fs'
import path from 'node:path'
import { glob } from 'glob'
import { convertSvgToComponent, generateIndexFile } from '../core/converter.mjs'
import { CACHE_FILE, processSvgFiles } from '../core/processor.mjs'
import { toPascalCase } from '../utils/naming.mjs'

/**
 * Dev mode: watches the SVG files for changes
 */
export async function dev(inputDir, outputDir, options = {}) {
  console.log('🎨 [SVGR] Watching SVG files for changes...')

  // Initial build
  await processSvgFiles(inputDir, outputDir, {
    clean: true,
    verbose: true,
    ...options,
  })

  const { colorVarNames = [] } = options

  // The built-in fs.watch in recursive mode
  const watcher = fs.watch(
    inputDir,
    { recursive: true, persistent: true },
    async (eventType, filename) => {
      // Ignore files that are not SVG
      if (!filename?.endsWith('.svg')) {
        return
      }

      const filePath = path.join(inputDir, filename)

      try {
        // From here on the output no longer matches the hash of the initial build.
        await fs.promises.rm(path.join(outputDir, CACHE_FILE), { force: true })

        // Check whether the file exists
        const exists = await fs.promises
          .access(filePath)
          .then(() => true)
          .catch(() => false)

        if (exists) {
          // The file was added or changed
          if (eventType === 'rename') {
            console.log(`\n📝 [SVGR] New SVG detected: ${filename}`)
          } else {
            console.log(`\n🔄 [SVGR] SVG changed: ${filename}`)
          }

          await convertSvgToComponent(filePath, outputDir, colorVarNames)

          // Update the index file
          const svgFiles = await glob('**/*.svg', {
            cwd: inputDir,
            absolute: true,
          })
          const components = svgFiles.map((svgPath) => {
            const basename = path.basename(svgPath)
            const componentName = toPascalCase(basename)
            return { componentName, outputFilename: `${componentName}.tsx` }
          })
          await generateIndexFile(components, outputDir)

          console.log('✓ [SVGR] Components updated')
        } else {
          // The file was deleted
          console.log(`\n🗑️  [SVGR] SVG deleted: ${filename}`)
          const componentName = toPascalCase(path.basename(filename))
          const outputPath = path.join(outputDir, `${componentName}.tsx`)

          await fs.promises.unlink(outputPath).catch(() => {})

          // Update the index file
          const svgFiles = await glob('**/*.svg', {
            cwd: inputDir,
            absolute: true,
          })
          const components = svgFiles.map((svgPath) => {
            const basename = path.basename(svgPath)
            const componentName = toPascalCase(basename)
            return { componentName, outputFilename: `${componentName}.tsx` }
          })
          await generateIndexFile(components, outputDir)

          console.log('✓ [SVGR] Component removed and index updated')
        }
      } catch (error) {
        console.error('❌ [SVGR] Error processing SVG:', error.message)
      }
    },
  )

  // Watcher errors
  watcher.on('error', (error) => {
    console.error('❌ [SVGR] Watcher error:', error)
  })

  console.log('👀 [SVGR] Watching for changes... (press Ctrl+C to stop)')
}
