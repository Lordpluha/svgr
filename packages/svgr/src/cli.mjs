import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from './modes/build.mjs'
import { dev } from './modes/dev.mjs'
import { resolvePath } from './utils/resolve-path.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Parses the command line arguments
 */
function parseArgs(argv) {
  const args = {
    mode: null,
    input: null,
    output: null,
    variables: null,
    format: null,
  }

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i]

    if (arg === '-i' || arg === '--input') {
      args.input = argv[++i]
    } else if (arg === '-o' || arg === '--output') {
      args.output = argv[++i]
    } else if (arg === '--variables' || arg === '--vars') {
      args.variables = argv[++i]
    } else if (arg === '--format') {
      args.format = argv[++i]
    } else if (!args.mode && (arg === 'build' || arg === 'dev' || arg === 'watch')) {
      args.mode = arg
    }
  }

  return args
}

/**
 * Runs the command line interface
 */
export async function runCli() {
  const args = parseArgs(process.argv)

  if (!args.mode || !args.input || !args.output) {
    console.error('Usage: react-svgr [command] [options]')
    console.error('\nCommands:')
    console.error('  build             Build SVG to React components once')
    console.error('  dev, watch        Watch mode for development')
    console.error('\nOptions:')
    console.error('  -i, --input      Input directory with SVG files (required)')
    console.error('  -o, --output     Output directory for React components (required)')
    console.error('  --variables      Comma-separated color variable names (optional)')
    console.error('  --format         Command that formats the output directory (optional)')
    console.error('\nExamples:')
    console.error('  # Build from the package assets')
    console.error('  react-svgr build -i ./assets/icons -o src/icons/svgr')
    console.error('\n  # Build from relative path')
    console.error('  react-svgr build -i ../ui/assets/icons -o src/icons/svgr')
    console.error('\n  # With color variables')
    console.error(
      '  react-svgr build -i ../icons -o ./output --variables "primaryColor,secondaryColor"',
    )
    console.error('\n  # Watch mode')
    console.error('  react-svgr dev --input ./assets/icons --output src/icons/svgr')
    process.exit(1)
  }

  try {
    // Resolve the paths: both @scope/package/path and plain ones
    const basePath = process.cwd()
    const inputDir = await resolvePath(args.input, basePath)
    const outputDir = args.output.startsWith('@')
      ? await resolvePath(args.output, basePath)
      : path.resolve(basePath, args.output)

    // Parse the names of the colour variables
    const colorVarNames = args.variables
      ? args.variables
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean)
      : []

    // Split by spaces, without a shell: the output directory is appended as the last argument
    const format = args.format?.split(/\s+/).filter(Boolean)
    const options = { colorVarNames, ...(format?.length && { format }) }

    console.log(`📂 Input:  ${inputDir}`)
    console.log(`📂 Output: ${outputDir}`)
    if (colorVarNames.length > 0) {
      console.log(`🎨 Color variables: ${colorVarNames.join(', ')}`)
    }
    console.log()

    if (args.mode === 'dev' || args.mode === 'watch') {
      await dev(inputDir, outputDir, options)
    } else if (args.mode === 'build') {
      await build(inputDir, outputDir, options)
    }
  } catch (error) {
    console.error('❌ Failed to resolve paths:', error.message)
    process.exit(1)
  }
}
