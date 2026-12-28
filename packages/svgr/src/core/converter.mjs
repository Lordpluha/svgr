import fs from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { transform } from '@svgr/core'
import { createSvgrConfig } from '../config/svgr-config.mjs'
import {
  collectColors,
  colorsAreMonochrome,
  createColorVariableMapping,
} from '../utils/color-detection.mjs'
import { toPascalCase } from '../utils/naming.mjs'

const readFile = promisify(fs.readFile)
const writeFile = promisify(fs.writeFile)
const mkdir = promisify(fs.mkdir)

/**
 * Converts an SVG to a React component
 * @param {string} svgPath - path of the SVG file
 * @param {string} outputDir - output directory
 * @param {string[]} colorVarNames - names of the colour variables
 */
export async function convertSvgToComponent(svgPath, outputDir, colorVarNames = []) {
  const svgContent = await readFile(svgPath, 'utf-8')
  const filename = path.basename(svgPath)
  const componentName = toPascalCase(filename)

  // One pass over the colours gives both the kind of icon and the mapping to variables
  const originalColors = collectColors(svgContent)
  const colors = new Set(originalColors.keys())
  const monochromeIcon = colorsAreMonochrome(colors)

  // Create the mapping if variable names are given
  const colorMapping =
    colorVarNames.length > 0 && !monochromeIcon
      ? createColorVariableMapping(colors, colorVarNames)
      : null

  const svgrConfig = createSvgrConfig(monochromeIcon, colorMapping)

  try {
    let jsCode = await transform(
      svgContent,
      {
        ...svgrConfig,
        componentName,
      },
      { componentName, filePath: svgPath },
    )

    // Post-processing: replace XML attributes with the JSX ones
    jsCode = jsCode
      .replace(/xmlns:xlink=/g, 'xmlnsXlink=')
      .replace(/xlink:href=/g, 'xlinkHref=')
      .replace(/xlink:type=/g, 'xlinkType=')
      .replace(/xlink:role=/g, 'xlinkRole=')
      .replace(/xlink:arcrole=/g, 'xlinkArcrole=')
      .replace(/xlink:title=/g, 'xlinkTitle=')
      .replace(/xlink:show=/g, 'xlinkShow=')
      .replace(/xlink:actuate=/g, 'xlinkActuate=')
      // Replace stroke-width with strokeWidth, and other attributes
      .replace(/stroke-width=/g, 'strokeWidth=')
      .replace(/stroke-linecap=/g, 'strokeLinecap=')
      .replace(/stroke-linejoin=/g, 'strokeLinejoin=')
      .replace(/stroke-miterlimit=/g, 'strokeMiterlimit=')
      .replace(/fill-rule=/g, 'fillRule=')
      .replace(/clip-rule=/g, 'clipRule=')
      .replace(/clip-path=/g, 'clipPath=')

    // Adapt the generated code to the colour mapping
    if (colorMapping && colorMapping.size > 0) {
      const varNames = Array.from(colorMapping.values())
      const colors = Array.from(colorMapping.keys())
      const propsInterface = varNames.map((name) => `  ${name}?: string`).join('\n')

      // Parameters with defaults: primaryColor = "#1ed760"
      const paramsWithDefaults = varNames
        .map((name, index) => {
          return `${name} = "${colors[index]}"`
        })
        .join(', ')
      const destructuredParams = `{ ${paramsWithDefaults}, ...props }`

      // Replace the default signature with one that has its own interface
      // Pattern: export const ComponentName = (props: SVGProps<SVGSVGElement>)
      jsCode = jsCode.replace(
        /export const (\w+) = \(props: (?:SVGProps<SVGSVGElement>|React\.SVGProps<SVGSVGElement>)\)/,
        (_match, name) => {
          return `interface ${name}Props extends SVGProps<SVGSVGElement> {\n${propsInterface}\n}\n\nexport const ${name} = (${destructuredParams}: ${name}Props)`
        },
      )

      // Replace the colours with variables in the JSX
      for (const [hexColor, varName] of colorMapping.entries()) {
        // The original value of the colour, if any
        const originalColor = originalColors?.get(hexColor) || hexColor

        // Escape the regex characters of the HEX value
        const escapedHex = hexColor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        // Escape those of the original value
        const escapedOriginal = originalColor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

        // Replace fill="HEX" and fill="original" with fill={varName}
        jsCode = jsCode.replace(new RegExp(`fill="${escapedHex}"`, 'gi'), `fill={${varName}}`)
        if (originalColor !== hexColor) {
          jsCode = jsCode.replace(
            new RegExp(`fill="${escapedOriginal}"`, 'gi'),
            `fill={${varName}}`,
          )
        }

        // Replace stroke="HEX" and stroke="original" with stroke={varName}
        jsCode = jsCode.replace(new RegExp(`stroke="${escapedHex}"`, 'gi'), `stroke={${varName}}`)
        if (originalColor !== hexColor) {
          jsCode = jsCode.replace(
            new RegExp(`stroke="${escapedOriginal}"`, 'gi'),
            `stroke={${varName}}`,
          )
        }

        // Replace stopColor="HEX" and stopColor="original" with stopColor={varName}
        jsCode = jsCode.replace(
          new RegExp(`stopColor="${escapedHex}"`, 'gi'),
          `stopColor={${varName}}`,
        )
        if (originalColor !== hexColor) {
          jsCode = jsCode.replace(
            new RegExp(`stopColor="${escapedOriginal}"`, 'gi'),
            `stopColor={${varName}}`,
          )
        }
      }
    }

    const outputFilename = `${componentName}.tsx`
    const outputPath = path.join(outputDir, outputFilename)

    await mkdir(path.dirname(outputPath), { recursive: true })
    await writeFile(outputPath, jsCode, 'utf-8')

    return { componentName, outputFilename, isMonochrome: monochromeIcon }
  } catch (error) {
    console.error(`❌ Error converting ${filename}:`, error.message)
    throw error
  }
}

/**
 * Generates index.ts, which exports all components
 */
export async function generateIndexFile(components, outputDir) {
  const exports = components
    .map(({ outputFilename }) => {
      const modulePath = `./${outputFilename.replace(/\.tsx$/, '')}`
      return `export * from '${modulePath}'`
    })
    .join('\n')

  const indexPath = path.join(outputDir, 'index.ts')
  await writeFile(indexPath, `${exports}\n`, 'utf-8')
}
