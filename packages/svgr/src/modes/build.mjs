import { processSvgFiles } from '../core/processor.mjs'

/**
 * Build mode: converts all SVG files once
 */
export async function build(inputDir, outputDir, options = {}) {
  console.log('🎨 [SVGR] Building SVG components...')

  try {
    await processSvgFiles(inputDir, outputDir, {
      clean: true,
      verbose: true,
      ...options,
    })
  } catch (error) {
    console.error('❌ [SVGR] Build failed:', error)
    process.exit(1)
  }
}
