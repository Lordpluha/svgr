# Using @lordpluha/svgr

## Quick Start

### 1. Installation

```sh
npm install -D @lordpluha/svgr
```

For a Vite project, [`@lordpluha/vite-svgr`](https://github.com/Lordpluha/svgr/tree/master/packages/vite-svgr) runs the same conversion as a plugin instead of an npm script.

### 2. Configure package.json

```json
{
  "scripts": {
    "icons:build": "react-svgr build -i ./icons -o ./src/icons/generated",
    "icons:watch": "react-svgr dev -i ./icons -o ./src/icons/generated"
  }
}
```

### 3. Run

```bash
pnpm icons:build    # One-time generation
pnpm icons:watch    # Watch mode
```

## Typical Use Cases

### From a tokens package in a monorepo

```json
{
  "scripts": {
    "icons": "react-svgr build -i @scope/design-tokens/icons -o src/icons"
  }
}
```

### With color variables

```bash
react-svgr build \
  -i ./icons \
  -o ./src/icons \
  --variables "primaryColor,secondaryColor"
```

This creates components with props for color control:

```tsx
<MyIcon primaryColor="#FF0000" secondaryColor="#00FF00" />
```

### Relative paths

```bash
# From a neighboring package
react-svgr build -i ../design-system/icons -o ./src/icons

# From the current directory
react-svgr build -i ./assets/icons -o ./src/components/icons
```

## CLI Options

| Option | Short | Description | Required |
|--------|-------|-------------|----------|
| `--input` | `-i` | Path to SVG files | ✅ |
| `--output` | `-o` | Path for component output | ✅ |
| `--variables` | `--vars` | Color variable names | ❌ |
| `--format` | | Command that formats the output directory | ❌ |

## Icon Types

### Monochrome (single-color)

If the only color of an SVG is black or white, it is replaced with `currentColor`. Any other single color is kept.

```tsx
// Original SVG: <path fill="#000000" />
// Result:
export const Icon = (props) => (
  <svg {...props}>
    <path fill="currentColor" />
  </svg>
);

// Usage:
<Icon className="text-blue-500" /> // Will be blue
```

### Multicolor

Without variables - colors are preserved:

```tsx
export const Icon = (props) => (
  <svg {...props}>
    <path fill="#FF0000" />
    <path fill="#00FF00" />
  </svg>
);
```

With variables - props are added:

```tsx
interface IconProps extends SVGProps<SVGSVGElement> {
  primaryColor?: string;
  secondaryColor?: string;
}

export const Icon = ({ primaryColor = "#ff0000", secondaryColor = "#00ff00", ...props }: IconProps) => (
  <svg {...props}>
    <path fill={primaryColor} />
    <path fill={secondaryColor} />
  </svg>
);
```

## Working with Package Scopes

A path that starts with `@scope/package` is looked up in the workspace, then in `node_modules`:

```bash
# Finds the icons directory of the package @scope/tokens
react-svgr build -i @scope/tokens/icons -o ./src/icons
```

## Integration Examples

### With React + TypeScript

```tsx
import { MyIcon } from './icons/generated/MyIcon';

function App() {
  return (
    <div>
      <MyIcon className="w-6 h-6 text-gray-500" />
      <MyIcon
        primaryColor="#1DB954"
        secondaryColor="#000000"
        className="w-8 h-8"
      />
    </div>
  );
}
```

### With Tailwind CSS

```tsx
<Icon className="w-6 h-6 text-blue-500 hover:text-blue-600" />
```

### In Storybook

```tsx
import { MyIcon } from './MyIcon';

export default {
  title: 'Icons/MyIcon',
  component: MyIcon,
};

export const Default = () => <MyIcon />;
export const WithColors = () => (
  <MyIcon primaryColor="#FF0000" secondaryColor="#00FF00" />
);
```

## Troubleshooting

### "Cannot find module @scope/tokens"

The package must be in the workspace or installed as a dependency. (`@scope/…` is a placeholder for your package.)

### Colors not being replaced by variables

Check the color order in SVG. Variables are assigned in order of appearance:
```bash
react-svgr build -i ./icons -o ./out --variables "first,second,third"
```

### Too many files being generated

Use `.gitignore` to exclude generated files:
```
src/icons/generated/
```

And add to package.json:
```json
{
  "files": [
    "dist",
    "!src/icons/generated"
  ]
}
```

## Watch Mode for Development

In dev mode, use watch for automatic regeneration:

```bash
react-svgr dev -i @scope/tokens/icons -o ./src/icons
```

When any SVG file changes, the components will be automatically recreated.
