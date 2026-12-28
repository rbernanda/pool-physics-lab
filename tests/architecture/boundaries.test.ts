import fs from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'

const srcRoot = path.resolve(process.cwd(), 'src')
const importPattern = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?from\s+)?['"]([^'"]+)['"]/g

function listSourceFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) results.push(...listSourceFiles(full))
    else if (/\.(ts|tsx)$/.test(entry.name)) results.push(full)
  }
  return results
}

function relative(file: string) {
  return path.relative(process.cwd(), file).replaceAll('\\', '/')
}

function layerOf(relPath: string) {
  const parts = relPath.replace(/^src\//, '').split('/')
  if (parts.length === 1) return 'root'
  if (parts[0] === 'features') return `feature:${parts[1]}`
  return parts[0]
}

const layerRank: Record<string, number> = {
  types: -1,
  physics: 0,
  shared: 1,
  domain: 2,
  state: 3,
  app: 5,
  root: 6,
}

function rankOf(layer: string) {
  return layer.startsWith('feature:') ? 4 : (layerRank[layer] ?? 99)
}

function buildGraph() {
  const files = listSourceFiles(srcRoot).map(relative)
  const fileSet = new Set(files)
  const adj = new Map<string, string[]>()
  const parentRelative: string[] = []
  const fixtureImports: string[] = []
  const layerViolations: string[] = []

  const resolve = (from: string, spec: string): string | null => {
    if (!spec.startsWith('@/') && !spec.startsWith('.')) return null
    const base = spec.startsWith('@/')
      ? 'src/' + spec.slice(2)
      : path.posix.join(path.posix.dirname(from), spec)
    for (const candidate of [
      base,
      base + '.ts',
      base + '.tsx',
      base + '/index.ts',
      base + '/index.tsx',
    ]) {
      if (fileSet.has(candidate)) return candidate
    }
    return null
  }

  for (const file of files) {
    const text = fs.readFileSync(path.resolve(process.cwd(), file), 'utf8')
    const fromLayer = layerOf(file)
    const deps = new Set<string>()
    if (text.includes('e2e/')) fixtureImports.push(file)
    let match: RegExpExecArray | null
    importPattern.lastIndex = 0
    while ((match = importPattern.exec(text))) {
      const spec = match[1]
      if (spec.startsWith('..')) parentRelative.push(`${file} -> ${spec}`)
      const target = resolve(file, spec)
      if (!target) continue
      deps.add(target)
      const toLayer = layerOf(target)
      if (
        fromLayer === toLayer ||
        fromLayer === 'types' ||
        toLayer === 'locales' ||
        toLayer === 'types'
      )
        continue
      if (fromLayer === 'physics') layerViolations.push(`${file} -> ${spec}`)
      else if (fromLayer === 'shared' && toLayer !== 'physics')
        layerViolations.push(`${file} -> ${spec}`)
      else if (fromLayer === 'domain' && toLayer !== 'physics' && toLayer !== 'shared')
        layerViolations.push(`${file} -> ${spec}`)
      else if (rankOf(toLayer) > rankOf(fromLayer)) layerViolations.push(`${file} -> ${spec}`)
    }
    adj.set(file, [...deps])
  }

  return { files, adj, parentRelative, fixtureImports, layerViolations }
}

function findCycles(adj: Map<string, string[]>): string[] {
  const visited = new Set<string>()
  const stack = new Set<string>()
  const cycles: string[] = []
  function dfs(node: string, trail: string[]) {
    visited.add(node)
    stack.add(node)
    for (const next of adj.get(node) ?? []) {
      if (stack.has(next)) {
        cycles.push(trail.slice(trail.indexOf(next)).concat(next).join(' -> '))
      } else if (!visited.has(next)) {
        dfs(next, trail.concat(next))
      }
    }
    stack.delete(node)
  }
  for (const node of adj.keys()) if (!visited.has(node)) dfs(node, [node])
  return cycles
}

it('enforces downward layer boundaries and prohibits parent-relative or e2e imports in src/', () => {
  const { parentRelative, fixtureImports, layerViolations } = buildGraph()
  expect(parentRelative).toEqual([])
  expect(fixtureImports).toEqual([])
  expect(layerViolations).toEqual([])
})

it('has zero file-level and feature-level circular dependencies across src/', () => {
  const { adj } = buildGraph()
  expect(findCycles(adj)).toEqual([])

  const featureAdj = new Map<string, string[]>()
  for (const [file, deps] of adj) {
    const from = layerOf(file)
    if (!from.startsWith('feature:')) continue
    const set = new Set(featureAdj.get(from) ?? [])
    for (const dep of deps) {
      const to = layerOf(dep)
      if (to.startsWith('feature:') && to !== from) set.add(to)
    }
    featureAdj.set(from, [...set])
  }
  expect(findCycles(featureAdj)).toEqual([])
})
