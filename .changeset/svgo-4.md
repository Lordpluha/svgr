---
"@lordpluha/svgr": minor
---

Icons are optimized with SVGO 4, called directly instead of through `@svgr/plugin-svgo`, which stays on SVGO 3. Transforms and numbers may be written differently. Run the generator once after the upgrade: the cache is dropped and all icons are generated again.
