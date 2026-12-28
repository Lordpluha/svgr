import convert from 'color-convert'
import colorName from 'color-name'

/**
 * Parses a colour string into an RGB array [r, g, b]
 */
function parseColor(colorString) {
  const c = colorString.toLowerCase().trim()

  // HEX
  if (c.startsWith('#')) {
    const hex = c.replace('#', '')
    // Short form (#000 -> #000000)
    const fullHex =
      hex.length === 3
        ? hex
            .split('')
            .map((h) => h + h)
            .join('')
        : hex
    return convert.hex.rgb(fullHex)
  }

  // RGB/RGBA
  const rgbMatch = c.match(/rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/)
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])]
  }

  // HSL/HSLA
  const hslMatch = c.match(/hsla?\s*\(\s*(\d+)\s*,\s*(\d+)%\s*,\s*(\d+)%/)
  if (hslMatch) {
    return convert.hsl.rgb([Number(hslMatch[1]), Number(hslMatch[2]), Number(hslMatch[3])])
  }

  // Named colours (color-name knows more than 140)
  if (colorName[c]) {
    return colorName[c]
  }

  // Not recognised
  return null
}

/**
 * RGB array to HEX
 */
function rgbToHex(rgb) {
  return `#${rgb.map((x) => x.toString(16).padStart(2, '0')).join('')}`
}

/**
 * Converts any colour to HEX
 */
function colorToHex(color) {
  const rgb = parseColor(color)
  return rgb ? rgbToHex(rgb) : color
}

const IGNORED = new Set(['none', 'transparent'])
/** A fill/stroke paint that is a colour (not `none`, `transparent` or a `url(#…)` reference). */
const isPaintColor = (color) => !IGNORED.has(color) && !color.startsWith('url(')
const isStopColor = (color) => !IGNORED.has(color)

/**
 * Every colour value the SVG paints with, lower-cased, in scan order: fill/stroke attributes,
 * fill/stroke in inline styles, then gradient stop-color attributes and stop inline styles.
 */
function* paintedColors(svgContent) {
  for (const match of svgContent.matchAll(/fill="([^"]+)"/g))
    yield [match[1].toLowerCase(), isPaintColor]
  for (const match of svgContent.matchAll(/stroke="([^"]+)"/g))
    yield [match[1].toLowerCase(), isPaintColor]
  for (const match of svgContent.matchAll(/style="([^"]+)"/g)) {
    const fill = match[1].match(/fill\s*:\s*([^;]+)/i)
    if (fill) yield [fill[1].trim().toLowerCase(), isPaintColor]
    const stroke = match[1].match(/stroke\s*:\s*([^;]+)/i)
    if (stroke) yield [stroke[1].trim().toLowerCase(), isPaintColor]
  }
  for (const match of svgContent.matchAll(/stop-color="([^"]+)"/g))
    yield [match[1].toLowerCase(), isStopColor]
  for (const match of svgContent.matchAll(/<stop[^>]*style="([^"]+)"/g)) {
    const stop = match[1].match(/stop-color\s*:\s*([^;]+)/i)
    if (stop) yield [stop[1].trim().toLowerCase(), isStopColor]
  }
}

/**
 * Collects the colours of an SVG in one pass
 * @returns {Map<string, string>} - HEX -> first original value, in order of appearance
 */
export function collectColors(svgContent) {
  const colorMap = new Map()
  for (const [color, accepts] of paintedColors(svgContent)) {
    if (!accepts(color)) continue
    const hexColor = colorToHex(color)
    if (!colorMap.has(hexColor)) colorMap.set(hexColor, color)
  }
  return colorMap
}

/**
 * Extracts all unique colours of an SVG
 */
export function extractColors(svgContent) {
  return new Set(collectColors(svgContent).keys())
}

/**
 * Extracts the colours with their original values
 * @returns {Map<string, string>} - HEX -> original value
 */
export function extractColorsWithOriginals(svgContent) {
  return collectColors(svgContent)
}

/**
 * Whether a set of HEX colours is monochrome: empty, or only black or only white
 * @param {Set<string>} colors
 */
export function colorsAreMonochrome(colors) {
  if (colors.size === 0) return true
  if (colors.size === 1) {
    const [color] = colors
    return color === '#000000' || color === '#ffffff'
  }
  return false
}

/**
 * Whether an SVG is monochrome
 */
export function isMonochrome(svgContent) {
  return colorsAreMonochrome(extractColors(svgContent))
}

/**
 * Maps colours to variable names
 * @param {Set<string>} colors - colours in HEX
 * @param {string[]} varNames - variable names, for example ['color1', 'color2']
 * @returns {Map<string, string>} - colour -> variable name
 */
export function createColorVariableMapping(colors, varNames = []) {
  const colorArray = Array.from(colors)
  const mapping = new Map()

  colorArray.forEach((color, index) => {
    // Use the given name or generate one
    const varName = varNames[index] || `color${index + 1}`
    mapping.set(color, varName)
  })

  return mapping
}

/**
 * Extracts the colours and maps them to variables
 * @param {string} svgContent - content of the SVG file
 * @param {string[]} varNames - variable names
 * @returns {{colors: Set<string>, mapping: Map<string, string>, originals: Map<string, string>}}
 */
export function extractColorsWithMapping(svgContent, varNames = []) {
  const originals = collectColors(svgContent)
  const colors = new Set(originals.keys())
  const mapping = createColorVariableMapping(colors, varNames)

  return { colors, mapping, originals }
}
