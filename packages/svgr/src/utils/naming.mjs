/**
 * Converts a file name to PascalCase for the component name
 * @param {string} filename - name of the SVG file
 * @returns {string} - component name in PascalCase
 */
export function toPascalCase(filename) {
  return filename
    .replace(/\.svg$/, '')
    .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase())
    .replace(/^(.)/, (chr) => chr.toUpperCase())
}
