# @lordpluha/svgr

Converter for SVG files to React/TypeScript components with advanced color handling.

## Key Features

- ✨ Automatic detection of monochrome and multicolor icons
- 🎨 Color extraction from all SVG attributes (fill, stroke, style, gradients)
- 🔧 Custom variable names for color control
- 👀 Dev mode with watch
- 📦 TypeScript support
- 🎯 CLI interface

## Installation

```sh
npm install -D @lordpluha/svgr
```

In a Vite project prefer [`@lordpluha/vite-svgr`](https://github.com/Lordpluha/svgr/tree/master/packages/vite-svgr): it runs the same conversion inside the build.

### `npm audit` warnings

SVGO 4.1 depends on versions of `css-select`, `css-what` and `domutils` with [known vulnerabilities](https://github.com/svg/svgo/pull/2357): crafted SVG files can hang or crash the conversion. Until SVGO releases the update, convert only SVG files you trust, or override the versions. The tests of this package run with these:

```json
{
  "overrides": {
    "css-select": "^7.0.0",
    "css-what": "^8.1.0",
    "domutils": "^4.1.0"
  }
}
```

This is for npm and Bun. pnpm reads `overrides` from `pnpm-workspace.yaml`, Yarn calls the field `resolutions`.

## Usage

### CLI

#### Basic conversion

```bash
# Build mode (one-time conversion)
react-svgr build -i ./assets/icons -o src/icons/svgr

# Dev mode (with file watching)
react-svgr dev -i ./assets/icons -o src/icons/svgr
```

#### With custom color variables

You can specify an array of variable names to be used for color control in SVG:

```bash
# With one variable
react-svgr build -i ../tokens/icons -o src/icons/svgr --variables "primaryColor"

# With multiple variables
react-svgr build -i ../tokens/icons -o src/icons/svgr --variables "primaryColor,secondaryColor,accentColor"

# In dev mode
react-svgr dev -i ../tokens/icons -o src/icons/svgr --variables "color1,color2"
```

#### With a formatter

The generated code is not formatted. `--format` runs a command on the output directory, which is appended as its last argument. The command is split by spaces and does not go through a shell. On Windows use `node` and the script of the formatter, because `pnpm` and `npx` are not executables there:

```bash
react-svgr build -i ./assets/icons -o src/icons/svgr --format "pnpm exec biome check --write"
```

### In npm scripts

```json
{
  "scripts": {
    "icons:build": "react-svgr build -i @scope/pkg/icons -o src/icons",
    "icons:watch": "react-svgr dev -i @scope/pkg/icons -o src/icons"
  }
}
```

### As a module

```javascript
import { build, dev, processSvgFiles, resolvePath } from '@lordpluha/svgr';
// or the per-mode entry points: '@lordpluha/svgr/build', '@lordpluha/svgr/dev'

// Build
await build(inputDir, outputDir, {
  colorVarNames: ['primaryColor', 'secondaryColor'],
});

// Watch mode
await dev(inputDir, outputDir, {
  colorVarNames: ['primaryColor'],
});
```

### Examples of generated components

Shortened and formatted; the SVG also gets `width="1em"`, `height="1em"`, `aria-hidden` and `focusable="false"`.

#### Without custom variables (multicolor icon)
```tsx
export const MyIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg {...props}>
    <path fill="#ff0000" d="..." />
    <path fill="#00ff00" d="..." />
  </svg>
);
```

#### With custom variables
```tsx
interface MyIconProps extends SVGProps<SVGSVGElement> {
  primaryColor?: string
  secondaryColor?: string
}

export const MyIcon = ({ primaryColor = "#ff0000", secondaryColor = "#00ff00", ...props }: MyIconProps) => (
  <svg {...props}>
    <path fill={primaryColor} d="..." />
    <path fill={secondaryColor} d="..." />
  </svg>
);
```

#### Monochrome icon

An icon whose only color is black or white uses `currentColor`. Any other single color is kept.

```tsx
export const MyIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg {...props}>
    <path fill="currentColor" d="..." />
  </svg>
);
```

## Component names

The name comes from the file name: `my-icon.svg` becomes `MyIcon`. A name that does not start with a Latin letter gets the prefix `Svg`: `24-hours.svg` becomes `Svg24Hours`.

Directories are not part of the name. If two files give the same name, also if only the case differs, the conversion stops and names both.

## Color Detection

The converter extracts colors from the following sources:

1. **`fill` and `stroke` attributes**
   ```xml
   <path fill="#FF0000" stroke="#000000" />
   ```

2. **Inline styles**
   ```xml
   <path style="fill: #FF0000; stroke: #000000" />
   ```

3. **Gradients**
   ```xml
   <linearGradient>
     <stop stop-color="#FF0000" />
     <stop style="stop-color: #00FF00" />
   </linearGradient>
   ```

`currentColor` stays as it is and gets no variable. Colors in `<style>` elements are kept but get no variables either.

A translucent color keeps its alpha: the default of its variable is written as `rgba()`.

## Variable Name Assignment Order

Colors are extracted in the order they appear in the SVG. The first unique color gets the first name from the array, the second gets the second, and so on.

For example, for an SVG with colors `#FF0000`, `#00FF00`, `#0000FF` and variable array `"primary,secondary"`:
- `#FF0000` → `primary`
- `#00FF00` → `secondary`
- `#0000FF` → `color3` (automatically generated name)

## API

### processSvgFiles(inputDir, outputDir, options)

Processes all SVG files from a directory.

**Parameters:**
- `inputDir` - path to the directory with SVG files
- `outputDir` - path for React component output
- `options` - options:
  - `clean` (boolean, default `true`) - delete the output directory first. Refused if it contains the SVG sources or the working directory
  - `verbose` (boolean) - verbose output
  - `colorVarNames` (string[]) - array of variable names for colors
  - `format` (string[]) - command that formats the output directory, for example `['pnpm', 'exec', 'biome', 'check', '--write']`

The output directory gets a `.svgr-cache.json` with a hash of the SVG files, the options and the version of this package. While it matches, nothing is regenerated. Paths in it are relative, so it can be committed together with the components.

### build(inputDir, outputDir, options) / dev(inputDir, outputDir, options)

One-time conversion / conversion plus file watching. Same `options` as `processSvgFiles`.

### resolvePath(inputPath, basePath)

Resolves `@scope/pkg/subpath` (a workspace package first, then one in `node_modules`), a path relative to `basePath`, or an absolute path, to an absolute directory.
