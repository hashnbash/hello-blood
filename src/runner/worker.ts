import { measureBenchmark, type Variant } from './benchmark.ts'
import { programInput, type Program } from './compiler.ts'
import { executeWithStreams, WasiError } from './wasi.ts'
import bloodUrl from '../engine/blood.bin?url'
import libraryUrl from '../engine/library.bin?url'

export type Request =
  | { kind: 'guided'; url: string; input: string }
  | { kind: 'source'; program: Program }
  | { kind: 'benchmark'; url: string; variant: Variant }

export type Reply =
  | { state: 'loading'; received?: number; total?: number }
  | { state: 'running' }
  | { state: 'success'; output: string; stderr: string; elapsed: number }
  | { state: 'error'; message: string; output?: string }

const send = (reply: Reply) => self.postMessage(reply)

async function loadEngine() {
  const controller = new AbortController()
  try {
    const files = await Promise.all([bloodUrl, libraryUrl].map(async url => {
      const response = await fetch(url, { signal: controller.signal })
      if (!response.ok || !response.body) throw new Error('Download failed.')
      const length = response.headers.has('content-encoding') ? 0 : Number(response.headers.get('content-length'))
      return { body: response.body, length }
    }))
    const total = files.every(file => file.length > 0) ? files[0].length + files[1].length : undefined
    let received = 0
    let nextUpdate = performance.now() + 300
    const [wasm, bytes] = await Promise.all(files.map(({ body }) => {
      // Count the compressed bytes. A cached load usually finishes before the first update.
      const measured = body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
        transform(chunk, stream) {
          received += chunk.byteLength
          if (!controller.signal.aborted && performance.now() >= nextUpdate) {
            send({ state: 'loading', received, total })
            nextUpdate = performance.now() + 250
          }
          stream.enqueue(chunk)
        },
      }))
      return new Response(measured.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    }))
    return { compiler: await WebAssembly.compile(wasm), library: new Uint8Array(bytes) }
  } finally {
    controller.abort()
  }
}

// Cache only read-only data. Every execution gets a fresh memory, program and streams.
const modules = new Map<string, WebAssembly.Module>()
let engine: Awaited<ReturnType<typeof loadEngine>> | undefined

async function compile(url: string) {
  if (!modules.has(url)) {
    const response = await fetch(url)
    if (!response.ok) throw new Error('Download failed.')
    modules.set(url, await WebAssembly.compile(await response.arrayBuffer()))
  }
  return modules.get(url)!
}

async function prepare(request: Request) {
  if (request.kind === 'source') {
    engine ??= await loadEngine()
    const { compiler, library } = engine
    return () => executeWithStreams(compiler, programInput(library, request.program))
  }
  const module = await compile(request.url)
  return request.kind === 'benchmark'
    ? () => ({ output: measureBenchmark(module, request.variant), stderr: '' })
    : () => executeWithStreams(module, request.input)
}

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  let run
  try {
    run = await prepare(data)
  } catch {
    send({ state: 'error', message: 'Could not load Blood. Check your connection, retry, or download the source.' })
    return
  }
  send({ state: 'running' })
  try {
    const start = performance.now()
    const result = run()
    send({ state: 'success', ...result, elapsed: performance.now() - start })
  } catch (error) {
    send({
      state: 'error',
      message: error instanceof Error ? error.message : 'Could not run this example.',
      output: error instanceof WasiError ? error.output : undefined,
    })
  }
}
