import fs from 'node:fs'
import path from 'node:path'
import { glob } from 'glob'

/** Looks for an installed package in `node_modules` of `basePath` and of its parents. */
function findInstalled(packageName, basePath) {
  let dir = path.resolve(basePath)
  while (true) {
    const candidate = path.join(dir, 'node_modules', packageName)
    if (fs.existsSync(path.join(candidate, 'package.json'))) return candidate
    const parent = path.dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

/**
 * Resolves a path into a package, or a plain path
 * Supports @scope/package/path, relative and absolute paths. A scoped package is looked up in the
 * workspace first, then in node_modules.
 * @param {string} inputPath - relative, absolute or package path
 * @param {string} basePath - directory that relative paths start from
 * @returns {Promise<string>} - absolute path
 */
export async function resolvePath(inputPath, basePath) {
  // An absolute path is returned as is
  if (path.isAbsolute(inputPath)) {
    return inputPath
  }

  // A path into a package starts with @
  if (inputPath.startsWith('@')) {
    const parts = inputPath.split('/')
    const scope = parts[0]
    const packageName = parts[1]
    const subPath = parts.slice(2).join('/')
    const fullPackageName = `${scope}/${packageName}`

    try {
      // Find the root of the monorepo, where pnpm-workspace.yaml is
      let currentDir = basePath
      let workspaceRoot = null

      while (currentDir !== path.parse(currentDir).root) {
        const workspaceFile = path.join(currentDir, 'pnpm-workspace.yaml')
        const packageJsonFile = path.join(currentDir, 'package.json')

        if (
          fs.existsSync(workspaceFile) ||
          (fs.existsSync(packageJsonFile) &&
            JSON.parse(fs.readFileSync(packageJsonFile, 'utf-8')).workspaces)
        ) {
          workspaceRoot = currentDir
          break
        }

        currentDir = path.dirname(currentDir)
      }

      if (!workspaceRoot) {
        throw new Error('Workspace root not found')
      }

      // Read the package patterns of pnpm-workspace.yaml
      const workspaceYaml = path.join(workspaceRoot, 'pnpm-workspace.yaml')
      let workspacePatterns = ['packages/*']

      if (fs.existsSync(workspaceYaml)) {
        const yamlContent = fs.readFileSync(workspaceYaml, 'utf-8')
        const patternsMatch = yamlContent.match(/packages:\s*\n((?:\s+-\s+.+\n?)+)/)
        if (patternsMatch) {
          workspacePatterns = patternsMatch[1]
            .split('\n')
            .map((line) => line.trim().replace(/^-\s+/, '').replace(/['"`]/g, ''))
            .filter(Boolean)
        }
      }

      // Find the package in the workspace.
      // The pattern is used as is, without turning `*` into `**`: for pnpm `apps/*` means exactly the
      // package directories. With `**` the search went deeper, into node_modules too, where a hoisted
      // linker puts real package.json files, and the first match by name could be a nested copy
      // of the package instead of its source.
      for (const pattern of workspacePatterns) {
        const packageDirs = await glob(pattern, {
          cwd: workspaceRoot,
          absolute: true,
          onlyDirectories: true,
        })

        for (const dir of packageDirs) {
          const pkgJsonPath = path.join(dir, 'package.json')
          if (fs.existsSync(pkgJsonPath)) {
            const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf-8'))
            if (pkgJson.name === fullPackageName) {
              return subPath ? path.join(dir, subPath) : dir
            }
          }
        }
      }

      throw new Error(`Package ${fullPackageName} not found in workspace`)
    } catch (error) {
      const installed = findInstalled(fullPackageName, basePath)
      if (installed) return path.join(installed, subPath)

      console.error(`Failed to resolve package path: ${inputPath}`, error.message)
      throw error
    }
  }

  // A plain relative path
  return path.resolve(basePath, inputPath)
}
