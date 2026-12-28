# @lordpluha/svgr

## 0.2.0

### Minor Changes

- ea8074f: Icons are optimized with SVGO 4, called directly instead of through `@svgr/plugin-svgo`, which stays on SVGO 3. Transforms and numbers may be written differently. Run the generator once after the upgrade: the cache is dropped and all icons are generated again.

## 0.1.0

### Minor Changes

- d34e8a9: First release: the `react-svgr` command, its API and the Vite plugin.
