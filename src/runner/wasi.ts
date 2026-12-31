export class WasiError extends Error {
  readonly output: string

  constructor(message: string, output: string) {
    super(message)
    this.output = output
  }
}

export function execute(module: WebAssembly.Module, input: string | Uint8Array) {
  return executeWithStreams(module, input).output
}

// Blood's wasm32-wasip1 target uses only the standard streams and proc_exit.
// Every run gets fresh linear memory and no filesystem, network or clock.
export function executeWithStreams(module: WebAssembly.Module, input: string | Uint8Array) {
  const stdin = typeof input === 'string' ? new TextEncoder().encode(input) : input
  let cursor = 0
  let status = 0
  const exit = Symbol('proc_exit')
  // The VM bounds guest writes across both streams. Allow room for the
  // compiler's own diagnostic even if the guest filled stderr before a trap.
  const streams = [new Uint8Array(65536), new Uint8Array(typeof input === 'string' ? 65536 : 65536 + 4096)]
  const sizes = [0, 0]
  let memory: WebAssembly.Memory

  function fd_read(fd: number, vectors: number, count: number, total: number) {
    if (fd !== 0) return 8 // WASI errno BADF
    const view = new DataView(memory.buffer)
    const start = cursor
    for (let i = 0; i < count && cursor < stdin.length; i++) {
      const addr = view.getUint32(vectors + i * 8, true)
      const len = Math.min(view.getUint32(vectors + i * 8 + 4, true), stdin.length - cursor)
      new Uint8Array(memory.buffer, addr, len).set(stdin.subarray(cursor, cursor + len))
      cursor += len
    }
    view.setUint32(total, cursor - start, true)
    return 0
  }

  function fd_write(fd: number, vectors: number, count: number, total: number) {
    if (fd !== 1 && fd !== 2) return 8
    const view = new DataView(memory.buffer)
    const stream = fd - 1
    const start = sizes[stream]
    for (let i = 0; i < count; i++) {
      const addr = view.getUint32(vectors + i * 8, true)
      const len = view.getUint32(vectors + i * 8 + 4, true)
      if (sizes[stream] + len > streams[stream].length) throw new Error('Output exceeded 64 KiB. Try a smaller input.')
      streams[stream].set(new Uint8Array(memory.buffer, addr, len), sizes[stream])
      sizes[stream] += len
    }
    view.setUint32(total, sizes[stream] - start, true)
    return 0
  }

  const instance = new WebAssembly.Instance(module, {
    wasi_snapshot_preview1: {
      fd_read,
      fd_write,
      proc_exit(code: number) {
        status = code
        throw exit
      },
    },
  })
  memory = instance.exports.memory as WebAssembly.Memory
  try {
    const start = instance.exports._start as () => void
    start()
  } catch (error) {
    if (error !== exit) {
      if (!(error instanceof WebAssembly.RuntimeError)) throw error
      status = 1
    }
  }
  const [stdout, stderr] = streams.map((stream, index) =>
    new TextDecoder().decode(stream.subarray(0, sizes[index])).replace(/\n$/, ''),
  )
  if (status) throw new WasiError(stderr || (typeof input === 'string'
    ? 'The program stopped at a runtime check. Try a different input.'
    : 'The browser compiler stopped. Try a smaller program or run the download locally.'), stdout)
  return { output: stdout, stderr }
}
