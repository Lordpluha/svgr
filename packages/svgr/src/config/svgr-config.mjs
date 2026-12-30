import jsx from '@svgr/plugin-jsx'
import { optimize } from 'svgo'

/** SVGR plugin. `@svgr/plugin-svgo` stays on SVGO 3, so SVGO is called directly. */
const svgo = (code, config, state) =>
  optimize(code, { ...config.svgoConfig, path: state.filePath }).data

/**
 * Creates the SVGR configuration for the kind of SVG
 * @param {boolean} isMonochrome - whether the SVG has a single colour
 * @param {Map<string, string>} colorVariables - colours mapped to variable names
 */
export function createSvgrConfig(isMonochrome, _colorVariables = null) {
  const baseConfig = {
    plugins: [svgo, jsx],
    typescript: true,
    icon: true,
    prettier: false,
    svg: true,
    exportType: 'named',
    jsxRuntime: 'automatic',
    native: false,
    svgProps: {
      'aria-hidden': 'true',
      focusable: 'false',
    },
    expandProps: 'end',
    template: (variables, { tpl }) => {
      return tpl`
${variables.imports};


${variables.interfaces};

export const ${variables.componentName} = (${variables.props}) => (
  ${variables.jsx}
);
`
    },
  }

  const commonPlugins = [
    {
      name: 'preset-default',
      params: {
        overrides: {
          cleanupIds: true,
        },
      },
    },
    // SVGO 4 no longer has it in the default preset
    { name: 'removeTitle' },
    {
      name: 'prefixIds',
      params: {
        prefix: (_node, info) => {
          if (!info?.path) {
            return 'svg'
          }

          return info.path
            .split(/[\\/]/)
            .pop()
            .replace('.svg', '')
            .replace(/[^a-zA-Z0-9-_]/g, '')
        },
        delim: '-',
      },
    },
    // Remove the xmlns:xlink attributes
    {
      name: 'removeAttrs',
      params: {
        attrs: ['xmlns:xlink'],
      },
    },
  ]

  if (isMonochrome) {
    // Monochrome icons: replace the colours with currentColor
    return {
      ...baseConfig,
      svgoConfig: {
        plugins: [
          ...commonPlugins,
          {
            name: 'convertColors',
            params: {
              currentColor: true,
            },
          },
        ],
      },
      replaceAttrValues: {
        '#000000': 'currentColor',
        '#000': 'currentColor',
        '#ffffff': 'currentColor',
        '#fff': 'currentColor',
        white: 'currentColor',
        black: 'currentColor',
      },
    }
  } else {
    // Multicolour icons: keep the original colours
    return {
      ...baseConfig,
      svgoConfig: {
        plugins: [
          ...commonPlugins.map((plugin) =>
            plugin.name === 'preset-default'
              ? {
                  ...plugin,
                  params: {
                    ...plugin.params,
                    overrides: {
                      ...plugin.params.overrides,
                      convertColors: false,
                    },
                  },
                }
              : plugin,
          ),
        ],
      },
    }
  }
}
