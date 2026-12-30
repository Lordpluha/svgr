---
"@lordpluha/svgr": minor
"@lordpluha/vite-svgr": minor
---

Icons that were converted wrongly:

- Two SVG files that give the same component name stop the conversion. Before, one replaced the other.
- `24-hours.svg` becomes `Svg24Hours` and `icon-.svg` becomes `Icon`. Before, the code did not compile.
- Colors of attributes in single quotes are kept. Before, the whole icon became `currentColor`.
- Translucent colors keep their alpha.
- Color variables also work for colors in `style` attributes.
- `currentColor` no longer becomes a color variable.

On Windows the ids inside an icon no longer contain the path of the project. The Vite plugin ignores directories whose name only starts like the input directory.
