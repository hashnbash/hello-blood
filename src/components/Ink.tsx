import { useLayoutEffect, useRef } from 'react'

// Print two overlapping ribbons on a halftone grid. The resting image is
// static; only a pointer passing over the ink schedules animation frames.
export function Ink() {
  const ref = useRef<HTMLCanvasElement>(null)

  useLayoutEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const pulses: { x: number; y: number; start: number }[] = []
    let frame = 0
    let width = 0
    let height = 0
    const bell = (x: number) => Math.exp(-x * x)

    function draw(time: number) {
      frame = 0
      while (pulses.length && (motion.matches || time - pulses[0].start >= 950)) pulses.shift()
      if (!width || !height) return
      ctx!.clearRect(0, 0, width, height)
      ctx!.fillStyle = '#dc1f3a'
      ctx!.beginPath()
      for (let x = 1; x < width; x += 3.5) {
        const u = x / width
        const fade = Math.sin(Math.PI * u)
        const phase = u * 13 + Math.sin(5 * u)
        let bend = 0
        let swell = 0
        for (const pulse of pulses) {
          const t = Math.max(0, time - pulse.start) / 950
          const d = Math.abs(x - pulse.x) - 160 * t
          const ripple = bell(d / 50) * (1 - t) ** 2
          bend += ripple * Math.cos(d / 19) * pulse.y
          swell += ripple
        }
        const mid = height * (.5 + .13 * fade * Math.sin(phase)) + bend
        const fold = height * .19 * fade * Math.cos(phase * 1.48)
        const spread = 3 + 9 * fade ** 2 + swell * 3
        for (let y = 1; y < height; y += 3.5) {
          const a = bell((y - mid - fold) / spread)
          const b = bell((y - mid + fold * .6) / (spread * 1.45))
          const radius = Math.min(1.7, (.98 * a + .65 * b) * fade * (1 + .35 * swell))
          if (radius < .25) continue
          ctx!.moveTo(x + radius, y)
          ctx!.arc(x, y, radius, 0, Math.PI * 2)
        }
      }
      ctx!.fill()
      if (pulses.length) frame = requestAnimationFrame(draw)
    }

    function disturb(event: PointerEvent) {
      if (motion.matches) return
      const now = performance.now()
      const last = pulses.at(-1)
      if (last && now - last.start < 60 && event.type === 'pointermove') return
      const force = event.type === 'pointerdown' ? 14 : 6
      pulses.push({ x: event.offsetX, y: event.offsetY > height / 2 ? force : -force, start: now })
      if (!frame) frame = requestAnimationFrame(draw)
    }

    const resize = new ResizeObserver(([entry]) => {
      const scale = Math.min(devicePixelRatio, 2)
      ;({ width, height } = entry.contentRect)
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      cancelAnimationFrame(frame)
      draw(performance.now())
    })
    resize.observe(canvas)
    canvas.addEventListener('pointermove', disturb)
    canvas.addEventListener('pointerdown', disturb)
    return () => {
      resize.disconnect()
      cancelAnimationFrame(frame)
      canvas.removeEventListener('pointermove', disturb)
      canvas.removeEventListener('pointerdown', disturb)
    }
  }, [])

  return <canvas aria-hidden="true" ref={ref} className="ink" />
}
