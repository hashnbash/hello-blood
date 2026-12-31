export type Variant = 'loop' | 'formula'

const loop = `priv fn total_cost(n: u64) -> u64 {
    let total: u64 = 0
    for cost in 1..=n {
        total += cost
    }
    total
}`

export function benchmarkSource(source: string, variant: Variant): string {
  if (variant === 'loop') return source

  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  const original = loop.replaceAll('\n', newline)
  const start = source.indexOf(original)
  if (start === -1 || start !== source.lastIndexOf(original)) {
    throw new Error('Expected one original total_cost loop in the benchmark lesson.')
  }
  const formula = ['priv fn total_cost(n: u64) -> u64 {', '    n * (n + 1) / 2', '}'].join(newline)
  return source.slice(0, start) + formula + source.slice(start + original.length)
}

const batches = {
  loop: { iterations: 8192, checksum: 8_809_503n },
  formula: { iterations: 2_097_152, checksum: 8_563_591n },
}

export function measureBenchmark(module: WebAssembly.Module, variant: Variant): string {
  const { exports } = new WebAssembly.Instance(module, {
    wasi_snapshot_preview1: {
      proc_exit(code: number) {
        throw new Error(`The benchmark stopped unexpectedly (exit ${code}).`)
      },
    },
  })
  const init = exports.__wasm_call_ctors as () => void
  const lessonTotal = exports.lesson_total as (n: number) => bigint
  const runBatch = exports.run_batch as (iterations: number, seed: number) => bigint
  init()

  const total = lessonTotal(4096)
  if (total !== 8_390_656n) throw new Error('The benchmark returned the wrong total.')

  const { iterations, checksum } = batches[variant]
  const seed = 37
  for (let i = 0; i < 5; i++) {
    if (runBatch(iterations, seed) !== checksum) throw new Error('The benchmark returned the wrong checksum.')
  }

  const samples = []
  const sampleCount = 10
  for (let i = 0; i < sampleCount; i++) {
    const start = performance.now()
    const result = runBatch(iterations, seed)
    const elapsed = performance.now() - start
    if (result !== checksum) throw new Error('The benchmark returned the wrong checksum.')
    samples.push(elapsed)
  }
  samples.sort((a, b) => a - b)
  const middle = sampleCount / 2
  const median = (samples[middle - 1] + samples[middle]) / 2
  if (median <= 0) throw new Error('The timer could not resolve the benchmark batch.')

  const nsPerCall = Number((median * 1e6 / iterations).toPrecision(3))
  return `Total: ${total}\nMedian: ${nsPerCall} ns/call (${sampleCount} samples)`
}
