import { useEffect, useRef, useState } from 'react'
import type { Reply, Request } from './worker.ts'

type Result = Reply | { state: 'empty' | 'stopped' }

export function useExecution() {
  const [result, setResult] = useState<Result>({ state: 'empty' })
  const active = useRef<Worker | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const running = result.state === 'loading' || result.state === 'running'

  function terminate() {
    window.clearTimeout(timer.current)
    timer.current = undefined
    active.current?.terminate()
    active.current = null
  }

  function cancel(state: 'stopped' | 'empty' = 'stopped') {
    if (timer.current !== undefined) terminate()
    setResult({ state })
  }

  function start(request: () => Request, receive: (output: string) => void) {
    if (timer.current !== undefined) terminate()
    function fail(message: string) {
      terminate()
      setResult({ state: 'error', message })
    }
    try {
      const job = request()
      const worker = active.current ?? new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      active.current = worker
      setResult({ state: 'loading' })
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (active.current !== worker) return
        setResult(data)
        if (data.state === 'loading') return
        window.clearTimeout(timer.current)
        timer.current = undefined
        if (data.state === 'running') {
          timer.current = window.setTimeout(() => {
            if (active.current === worker) fail('This run timed out. Try a smaller input or check for an endless loop.')
          }, job.kind === 'source' ? 20000 : 10000)
        } else if (data.state === 'success') receive(data.output)
      }
      worker.onerror = () => {
        if (active.current === worker) fail('The runner couldn’t start. Try again or download the source.')
      }
      timer.current = window.setTimeout(() => {
        if (active.current === worker) fail('Blood took too long to load. Check your connection and try again.')
      }, job.kind === 'source' ? 60000 : 10000)
      worker.postMessage(job)
    } catch (error) {
      setResult({ state: 'error', message: error instanceof Error ? error.message : 'Could not run this example.' })
      if (timer.current !== undefined) terminate()
    }
  }

  useEffect(() => terminate, [])

  return { result, running, cancel, start }
}
