# @lordpluha/vite-svgr

A Vite plugin that runs [`@lordpluha/svgr`](https://github.com/Lordpluha/svgr/tree/master/packages/svgr) inside the Vite pipeline. SVG sources are compiled to React components when a build starts and again whenever an SVG changes. The tests run on Vite 5, 6, 7 and 8.

```sh
npm install -D @lordpluha/vite-svgr
```

## Usage

```ts
// vite.config.ts
import { svgrPlugin } from '@lordpluha/vite-svgr'

export default defineConfig({
  plugins: [
    svgrPlugin({
      input: './icons',                                // SVG directory
      output: './src/icons/generated',                 // generated components
      variables: ['primaryColor', 'secondaryColor'],   // optional, for multicolour icons
    }),
  ],
})
```

## Options

| Option | Type | Description |
|---|---|---|
| `input` | `string` | SVG source directory: `@scope/pkg/subpath`, relative to `cwd`, or absolute |
| `output` | `string` | Directory for the generated components. It is cleaned before each run and may also be an `@scope/pkg/subpath` |
| `variables` | `string[]` | Colour variable names for multicolour icons. Default `[]` |
| `format` | `string[]` | Command that formats the generated files; the output directory is appended. For example `['pnpm', 'exec', 'biome', 'check', '--write']`. Default: no formatting. On Windows use `node` and the script of the formatter, because `pnpm` and `npx` are not executables there |

## Behaviour

- **Build:** components are generated once in `buildStart`, before any module transforms.
- **Watch mode:** components are regenerated when an `.svg` under `input` changes. Other file changes do not trigger a run.
- **Dev server:** the plugin watches the input directory, regenerates, and sends a full reload.

The plugin is registered as `vite-svgr`. Its only export is `svgrPlugin(options: SvgrPluginOptions): Plugin`, with types in `src/index.d.mts`.
