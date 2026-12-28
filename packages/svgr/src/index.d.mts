export interface SvgrOptions {
  /** Delete the output directory before generating. Default `true`. */
  clean?: boolean
  /** Log every component. Default `false` in `processSvgFiles`, `true` in `build` and `dev`. */
  verbose?: boolean
  /** Prop names for the colours of multicolour icons, in order of appearance. */
  colorVarNames?: string[]
  /**
   * Command that formats the generated files; the output directory is appended to it.
   * For example `['pnpm', 'exec', 'biome', 'check', '--write']`. Without it nothing is formatted.
   */
  format?: string[] | null
}

/** Converts every SVG of a directory. Does nothing when neither the SVGs nor the options changed. */
export declare function processSvgFiles(
  inputDir: string,
  outputDir: string,
  options?: SvgrOptions,
): Promise<void>

/** Converts once. Exits the process with code 1 on failure. */
export declare function build(
  inputDir: string,
  outputDir: string,
  options?: SvgrOptions,
): Promise<void>

/** Converts, then watches the input directory. */
export declare function dev(
  inputDir: string,
  outputDir: string,
  options?: SvgrOptions,
): Promise<void>

/** Resolves `@scope/package/path`, a relative or an absolute path to an absolute one. */
export declare function resolvePath(inputPath: string, basePath: string): Promise<string>
