import convert from 'color-convert'
import colorName from 'color-name'

/** Parses an alpha channel: `0.5` or `50%`. */
const parseAlpha = (alpha = '1') =>
  alpha.endsWith('%') ? Number.parseFloat(alpha) / 100 : Number(alpha)

/**
 * Parses a colour string into an RGB array [r, g, b] and its alpha
 */
function parseColor(colorString) {
  const c = colorString.toLowerCase().trim()

  if (/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(c)) {
    const hex = c.slice(1)
    // Short form (#000 -> #000000)
    const fullHex = hex.length < 6 ? hex.replace(/./g, '$&$&') : hex
    return {
      rgb: convert.hex.rgb(fullHex.slice(0, 6)),
      alpha: fullHex.length === 8 ? Number.parseInt(fullHex.slice(6), 16) / 255 : 1,
    }
  }

  // RGB/RGBA
  const rgbMatch = c.match(
    /^rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+%?)\s*)?\)$/,
  )
  if (rgbMatch) {
    return { rgb: rgbMatch.slice(1, 4).map(Number), alpha: parseAlpha(rgbMatch[4]) }
  }

  // HSL/HSLA
  const hslMatch = c.match(
    /^hsla?\s*\(\s*(\d+)\s*,\s*(\d+)%\s*,\s*(\d+)%\s*(?:,\s*([\d.]+%?)\s*)?\)$/,
  )
  if (hslMatch) {
    return { rgb: convert.hsl.rgb(hslMatch.slice(1, 4).map(Number)), alpha: parseAlpha(hslMatch[4]) }
  }

  // Named colours (color-name knows more than 140)
  if (Object.hasOwn(colorName, c)) {
    return { rgb: colorName[c], alpha: 1 }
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
 * One spelling for every way to write a colour: HEX, or rgba() if it is translucent.
 * An unrecognised value is returned as is.
 */
export function normalizeColor(color) {
  const parsed = parseColor(color)
  if (!parsed) return color.toLowerCase().trim()
  const { rgb, alpha } = parsed
  // Three digits tell all 256 values of #rrggbbaa apart
  return alpha < 1 ? `rgba(${rgb.join(', ')}, ${Number(alpha.toFixed(3))})` : rgbToHex(rgb)
}

/** Values that take the colour from elsewhere or paint nothing. */
const IGNORED = new Set(['none', 'transparent', 'currentcolor'])
/** A fill/stroke paint that is a colour, not a keyword or a `url(#…)` reference. */
const isPaintColor = (color) => !IGNORED.has(color) && !color.startsWith('url(')
const isStopColor = (color) => !IGNORED.has(color)

/** The values of an attribute, in double or single quotes. */
function* attributeValues(svgContent, name) {
  for (const match of svgContent.matchAll(new RegExp(`${name}\\s*=\\s*(?:"([^"]+)"|'([^']+)')`, 'g')))
    yield match[1] ?? match[2]
}

/**
 * Every colour value the SVG paints with, lower-cased, in scan order: fill/stroke attributes,
 * fill/stroke in inline styles, then gradient stop-color attributes and stop inline styles.
 */
function* paintedColors(svgContent) {
  for (const value of attributeValues(svgContent, 'fill')) yield [value.toLowerCase(), isPaintColor]
  for (const value of attributeValues(svgContent, 'stroke'))
    yield [value.toLowerCase(), isPaintColor]
  for (const style of attributeValues(svgContent, 'style')) {
    const fill = style.match(/fill\s*:\s*([^;]+)/i)
    if (fill) yield [fill[1].trim().toLowerCase(), isPaintColor]
    const stroke = style.match(/stroke\s*:\s*([^;]+)/i)
    if (stroke) yield [stroke[1].trim().toLowerCase(), isPaintColor]
  }
  for (const value of attributeValues(svgContent, 'stop-color'))
    yield [value.toLowerCase(), isStopColor]
  for (const style of attributeValues(svgContent, '<stop[^>]*style')) {
    const stop = style.match(/stop-color\s*:\s*([^;]+)/i)
    if (stop) yield [stop[1].trim().toLowerCase(), isStopColor]
  }
}

/**
 * Collects the colours of an SVG in one pass
 * @returns {Map<string, string>} - normalized colour -> first original value, in order of appearance
 */
export function collectColors(svgContent) {
  const colorMap = new Map()
  for (const [color, accepts] of paintedColors(svgContent)) {
    if (!accepts(color)) continue
    const hexColor = normalizeColor(color)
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
 * @param {string} svgContent - next to currentColor, black and white are colours of their own
 */
export function colorsAreMonochrome(colors, svgContent = '') {
  if (colors.size === 0) return true
  if (colors.size === 1) {
    const [color] = colors
    return (color === '#000000' || color === '#ffffff') && !/currentcolor/i.test(svgContent)
  }
  return false
}

/**
 * Whether an SVG is monochrome
 */
export function isMonochrome(svgContent) {
  return colorsAreMonochrome(extractColors(svgContent), svgContent)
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
