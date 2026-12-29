import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { processSvgFiles } from './processor.mjs'

let base
let output

const svg = (content) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${content}</svg>`
const A = 'd="M1 1h9v9z"'
const B = 'd="M12 12h9v9z"'

/** Generates components from `{ fileName: svg }` and returns the code of the first one. */
async function generate(icons, colorVarNames = []) {
  for (const [name, content] of Object.entries(icons))
    fs.writeFileSync(path.join(base, 'icons', name), content)
  await processSvgFiles(path.join(base, 'icons'), output, { colorVarNames })
  const [file] = fs.readdirSync(output).filter((name) => name.endsWith('.tsx'))
  return fs.readFileSync(path.join(output, file), 'utf-8')
}

beforeEach(() => {
  // Inside the package, so that TypeScript finds the types of React
  base = fs.mkdtempSync(path.join(import.meta.dirname, '../../.test-'))
  output = path.join(base, 'out')
  fs.mkdirSync(path.join(base, 'icons'))
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  fs.rmSync(base, { recursive: true, force: true })
})

describe('colours', () => {
  it('keeps the colours of attributes in single quotes', async () => {
    const icon = svg(`<path fill="#ff0000" ${A}/><path fill="#00ff00" ${B}/>`).replaceAll('"', "'")

    const code = await generate({ 'a.svg': icon })

    expect(code).toContain('fill="#ff0000"')
    expect(code).toContain('fill="#00ff00"')
  })

  it.each([
    ['#ff000080', 'rgba(255, 0, 0, 0.502)'],
    ['#f008', 'rgba(255, 0, 0, 0.533)'],
    ['rgba(255, 0, 0, .5)', 'rgba(255, 0, 0, 0.5)'],
    ['rgba(255, 0, 0, 50%)', 'rgba(255, 0, 0, 0.5)'],
    ['hsla(0, 100%, 50%, 0.25)', 'rgba(255, 0, 0, 0.25)'],
    ['#ff0000ff', '#ff0000'],
    ['rgb(255 0 0 / 50%)', 'rgb(255 0 0 / 50%)'],
  ])('keeps the alpha of %s in the default of its variable', async (color, expected) => {
    const code = await generate(
      { 'a.svg': svg(`<path fill="${color}" ${A}/><path fill="#00f" ${B}/>`) },
      ['first', 'second'],
    )

    expect(code).toContain(`first = "${expected}", second = "#0000ff"`)
    expect(code).toContain('fill={first}')
    expect(code).toContain('fill={second}')
  })

  it('does not replace translucent black with an opaque currentColor', async () => {
    const code = await generate({ 'a.svg': svg(`<path fill="#00000080" ${A}/>`) })

    expect(code).toContain('fill="#00000080"')
  })

  it('binds colours in inline styles to their variables', async () => {
    const code = await generate(
      {
        'a.svg': svg(
          `<path style="fill:#f00;stroke:rgba(0, 0, 255, 0.5)" ${A}/><path style="fill:#00f" ${B}/>`,
        ),
      },
      ['first', 'second', 'third'],
    )

    expect(code).toContain('fill: first')
    expect(code).toContain('stroke: second')
    expect(code).toContain('fill: third')
  })

  it('makes no variable of currentColor', async () => {
    const code = await generate({ 'a.svg': svg(`<path fill="currentColor" ${A}/>`) }, ['first'])

    expect(code).toContain('fill="currentColor"')
    expect(code).not.toContain('first')
  })

  it('tells black from currentColor in the same icon', async () => {
    const code = await generate(
      { 'a.svg': svg(`<path fill="currentColor" ${A}/><path stroke="#000" ${B}/>`) },
      ['first'],
    )

    expect(code).toContain('fill="currentColor"')
    expect(code).toContain('stroke={first}')
  })
})

it('generates code that TypeScript accepts', async () => {
  const icons = {
    '24-hours.svg': svg(`<path fill="#fff" ${A}/>`),
    'trailing-.svg': svg(`<path fill="#fff" ${A}/>`),
    'styled.svg': svg(`<path style="fill:#f00;stroke-width:2" ${A}/><path fill="#00f" ${B}/>`),
    'gradient.svg': svg(
      `<defs><linearGradient id="g"><stop stop-color="#f00"/><stop offset="1" style="stop-color:#00f8"/></linearGradient></defs><path fill="url(#g)" ${A}/>`,
    ),
    'css.svg': svg(`<style>.a{fill:red}.b>path{stroke:#00f}</style><g class="b"><path class="a" ${A}/></g>`),
    'link.svg': `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 24 24"><defs><path id="p" ${A}/></defs><use xlink:href="#p" fill="#f00"/><use xlink:href="#p" x="9" fill="#0f0"/></svg>`,
  }
  await generate(icons, ['first'])

  const program = ts.createProgram([path.join(output, 'index.ts')], {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    types: [],
  })
  const errors = ts
    .getPreEmitDiagnostics(program)
    .map(({ messageText }) => ts.flattenDiagnosticMessageText(messageText, ' '))
  expect(errors).toEqual([])
  expect(fs.readdirSync(output).filter((name) => name.endsWith('.tsx'))).toHaveLength(6)
}, 30_000)
