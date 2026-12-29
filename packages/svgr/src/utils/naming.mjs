import path from 'node:path'

/**
 * Converts a file name to PascalCase for the component name
 * @param {string} filename - name of the SVG file
 * @returns {string} - component name in PascalCase
 */
export function toPascalCase(filename) {
  const name = filename
    .replace(/\.svg$/, '')
    .replace(/[^a-zA-Z0-9]+$/, '')
    .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase())
    .replace(/^(.)/, (chr) => chr.toUpperCase())

  // An identifier cannot start with a digit or be empty
  return /^[A-Z]/.test(name) ? name : `Svg${name}`
}

/**
 * Throws if two SVG files would generate the same component. Case does not count, because the file
 * systems of macOS and Windows ignore it.
 * @param {string[]} svgFiles - paths of the SVG files
 */
export function assertUniqueNames(svgFiles) {
  const seen = new Map()
  for (const file of [...svgFiles].sort()) {
    const name = toPascalCase(path.basename(file))
    const other = seen.get(name.toLowerCase())
    if (other) {
      throw new Error(`Both ${other} and ${file} generate the component ${name}. Rename one of them.`)
    }
    seen.set(name.toLowerCase(), file)
  }
}
