# svgr

SVG files to typed React components, with props for the colours of multicolour icons.

| Package | What it does |
| --- | --- |
| [`@lordpluha/svgr`](packages/svgr) | The converter: `react-svgr` command and API |
| [`@lordpluha/vite-svgr`](packages/vite-svgr) | Vite plugin that runs the converter in dev and build |

Built on [SVGR](https://react-svgr.com).

## Development

Node 24 and pnpm. `pnpm install`, then `pnpm test`.

Branch from `develop` and open a pull request into it. Run `pnpm changeset` with each change to a package.
Releases: [docs/releasing.md](docs/releasing.md).
