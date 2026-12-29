import { describe, expect, it } from 'vitest'
import { assertUniqueNames, toPascalCase } from './naming.mjs'

describe('toPascalCase', () => {
  it('capitalizes a simple lowercase name', () => {
    expect(toPascalCase('icon.svg')).toBe('Icon')
  })

  it('converts kebab-case to PascalCase', () => {
    expect(toPascalCase('my-icon.svg')).toBe('MyIcon')
  })

  it('converts underscore_case to PascalCase', () => {
    expect(toPascalCase('my_icon.svg')).toBe('MyIcon')
  })

  it('keeps already PascalCase names intact', () => {
    expect(toPascalCase('MyIcon.svg')).toBe('MyIcon')
  })

  it('handles multiple separators', () => {
    expect(toPascalCase('my-icon-name.svg')).toBe('MyIconName')
  })

  it('handles mixed separators (dash and underscore)', () => {
    expect(toPascalCase('my-icon_name.svg')).toBe('MyIconName')
  })

  it('handles consecutive separators', () => {
    expect(toPascalCase('my--icon.svg')).toBe('MyIcon')
  })

  it('handles names with digits', () => {
    expect(toPascalCase('icon-16.svg')).toBe('Icon16')
  })

  it.each([
    ['16-icon.svg', 'Svg16Icon'],
    ['-16.svg', 'Svg16'],
    ['icon-.svg', 'Icon'],
    ['иконка.svg', 'Svg'],
  ])('turns %s into the valid identifier %s', (filename, name) => {
    expect(toPascalCase(filename)).toBe(name)
  })

  it('removes the .svg extension', () => {
    const result = toPascalCase('arrow.svg')
    expect(result).not.toContain('.svg')
  })

  it('handles names with numbers in the middle', () => {
    expect(toPascalCase('icon-24px.svg')).toBe('Icon24px')
  })

  it('handles a single character name', () => {
    expect(toPascalCase('a.svg')).toBe('A')
  })

  it('removes only the trailing .svg extension, not an inner ".svg"', () => {
    expect(toPascalCase('my.svg-icon.svg')).toBe('MySvgIcon')
  })
})

describe('assertUniqueNames', () => {
  it('accepts different names', () => {
    expect(() => assertUniqueNames(['/a/home.svg', '/b/house.svg'])).not.toThrow()
  })

  it.each([
    ['the same file name in two directories', ['/b/home.svg', '/a/home.svg'], '/a/home.svg and /b/home.svg'],
    ['names that differ in separators', ['/my-icon.svg', '/my_icon.svg'], 'component MyIcon'],
    ['names that differ in case', ['/myicon.svg', '/my-icon.svg'], '/my-icon.svg and /myicon.svg'],
  ])('rejects %s', (_name, files, message) => {
    expect(() => assertUniqueNames(files)).toThrow(message)
  })
})
