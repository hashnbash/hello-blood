import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { benchmarkFingerprint, benchmarkSourceSection } from '../scripts/benchmark.ts'
import { benchmarkSource, measureBenchmark } from '../src/runner/benchmark.ts'

test('benchmark variants preserve the standalone native lesson outside total_cost', () => {
  const source = readFileSync(new URL('../lessons/benchmarks.blood', import.meta.url), 'utf8')
  assert.equal(benchmarkSource(source, 'loop'), source)

  const formula = benchmarkSource(source, 'formula')
  const total = /^priv fn total_cost\(n: u64\) -> u64 \{\r?\n[\s\S]*?^\}/m
  assert.match(source, total)
  assert.match(formula, /^priv fn total_cost\(n: u64\) -> u64 \{\r?\n    n \* \(n \+ 1\) \/ 2\r?\n\}$/m)
  assert.equal(formula.replace(total, ''), source.replace(total, ''))
  assert.throws(() => benchmarkSource(source.replace(total, ''), 'formula'), /total_cost/)
})

for (const variant of ['loop', 'formula'] as const) {
  test(`benchmark ${variant}: Wasm is current and measures real batches`, () => {
    const path = new URL(`../src/bench/${variant}.wasm`, import.meta.url)
    const module = new WebAssembly.Module(readFileSync(path))
    const fingerprints = WebAssembly.Module.customSections(module, benchmarkSourceSection)
    assert.deepEqual(fingerprints.map(bytes => Buffer.from(bytes)), [benchmarkFingerprint(variant)],
      `Stale ${variant}.wasm; rebuild the benchmark modules.`)
    assert.deepEqual(WebAssembly.Module.imports(module), [
      { module: 'wasi_snapshot_preview1', name: 'proc_exit', kind: 'function' },
    ])
    const output = measureBenchmark(module, variant)
    const measurement = /^Total: 8390656\nMedian: (\d+(?:\.\d+)?) ns\/call \(10 samples\)$/.exec(output)
    assert(measurement, output)
    assert(Number(measurement[1]) > 0, output)
  })
}
