# @lordpluha/svgr

## 0.3.0

### Minor Changes

- e41482f: Icons that were converted wrongly:
  
  - Two SVG files that give the same component name stop the conversion. Before, one replaced the other.
  - `24-hours.svg` becomes `Svg24Hours` and `icon-.svg` becomes `Icon`. Before, the code did not compile.
  - Colors of attributes in single quotes are kept. Before, the whole icon became `currentColor`.
  - Translucent colors keep their alpha.
  - Color variables also work for colors in `style` attributes.
  - `currentColor` no longer becomes a color variable.
  
  On Windows the ids inside an icon no longer contain the path of the project. The Vite plugin ignores directories whose name only starts like the input directory.

## 0.2.0

### Minor Changes

- ea8074f: Icons are optimized with SVGO 4, called directly instead of through `@svgr/plugin-svgo`, which stays on SVGO 3. Transforms and numbers may be written differently. Run the generator once after the upgrade: the cache is dropped and all icons are generated again.

## 0.1.0

### Minor Changes

- d34e8a9: First release: the `react-svgr` command, its API and the Vite plugin.
