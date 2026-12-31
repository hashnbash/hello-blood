import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { packageManifest, version } from '../src/course/model.ts'
import { benchmarkSource, type Variant } from '../src/runner/benchmark.ts'

const variants = ['loop', 'formula'] as const
const target = ['--target', 'wasm32-wasip1', '--emit', 'cdylib', '--opt', '3']
const assets = new URL('../src/bench/', import.meta.url)
export const benchmarkSourceSection = 'blood.benchmark.source'

function inputs(variant: Variant) {
  const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
  const source = benchmarkSource(read('lessons/benchmarks.blood'), variant)
  const bridge = read('runtime/bench/bridge.blood')
  const manifest = read('runtime/bench/package.blood')
  return { source, program: `${source}\n${bridge}`, manifest }
}

function fingerprint({ program, manifest }: ReturnType<typeof inputs>): Buffer {
  return createHash('sha256').update([version, ...target, program, manifest].join('\0')).digest()
}

export function benchmarkFingerprint(variant: Variant): Buffer {
  return fingerprint(inputs(variant))
}

export function buildBenchmarks(): void {
  const cwd = mkdtempSync(join(tmpdir(), 'hello-blood-bench-'))
  function blood(...args: string[]) {
    return execFileSync('blood', args, {
      cwd, encoding: 'utf8', timeout: 120000, stdio: ['ignore', 'pipe', 'inherit'],
      env: { ...process.env, BLOOD_TOOLCHAIN: 'local', BLOOD_OFFLINE: '1', BLOOD_JOBS: '3' },
    })
  }

  try {
    assert(blood('--version').startsWith(`blood ${version} `), `Install Blood ${version} to build the benchmarks.`)
    const files = variants.map(variant => {
      const input = inputs(variant)
      const { source, program, manifest } = input
      writeFileSync(join(cwd, 'main.blood'), source)
      writeFileSync(join(cwd, 'package.blood'), packageManifest(source))
      blood('check')
      blood('lint')
      assert.equal(blood('run').trimEnd(), '8390656', `${variant} benchmark total on the host`)
      blood('bench', '--samples', '10')

      writeFileSync(join(cwd, 'main.blood'), program)
      writeFileSync(join(cwd, 'package.blood'), manifest)
      blood('build', 'batch_cost', ...target, '-o', 'bench.wasm')
      const wasm = readFileSync(join(cwd, 'bench.wasm'))

      // Both lengths fit in a single unsigned LEB128 byte.
      const name = Buffer.from(benchmarkSourceSection)
      const digest = fingerprint(input)
      const section = Buffer.from([0, 1 + name.length + digest.length, name.length])
      const bytes = Buffer.concat([wasm, section, name, digest])
      assert(WebAssembly.validate(bytes), `Invalid ${variant} benchmark module`)
      return { variant, bytes }
    })

    mkdirSync(assets, { recursive: true })
    for (const { variant, bytes } of files) writeFileSync(new URL(`${variant}.wasm`, assets), bytes)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
