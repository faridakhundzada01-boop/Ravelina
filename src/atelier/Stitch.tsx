import { useEffect, useRef } from 'react'
import { Needle, RunningStitch } from './Needlework'

// Lay a loose loop at each seam, keeping the thread inside the text gutter.
function pattern(width: number, heights: number[]) {
  const mid = width / 2
  let y = 0
  let d = `M${mid} 0`
  heights.forEach((height, i) => {
    const bow = mid * (i % 2 ? -1 : 1)
    const loop = i === heights.length - 1 ? 0 : mid * .58
    d += `C${mid - bow} ${y + height * .26} ${mid + bow} ${y + height * .7} ${mid} ${y + height - loop}`
    y += height
    if (loop) d += `c${-bow} ${loop * 2} ${bow} ${loop * 2} 0 0`
  })
  return d
}

export function Stitch() {
  const svg = useRef<SVGSVGElement>(null)
  const guide = useRef<SVGPathElement>(null)
  const thread = useRef<SVGPathElement>(null)
  const needle = useRef<SVGGElement>(null)
  useEffect(() => {
    const track = svg.current!
    const story = track.parentElement!
    const line = thread.current!
    const chapters = Array.from(story.querySelectorAll<HTMLElement>('.chapter'))
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0, length = 0, start = 0, span = 0
    let count = 0
    let centers: number[] = []
    let last = -1

    function draw() {
      frame = 0
      const y = window.scrollY
      const progress = media.matches ? 1 : Math.min(1, Math.max(0, (y - start) / span))
      if (progress !== last) {
        last = progress
        // Ease the point into the hole and hold it there while the shaft sinks.
        const phase = (progress * count) % 1
        const depth = Math.max(0, 1 - Math.abs(phase - .62) / .38)
        const pierce = depth * depth * (3 - 2 * depth)
        const sewn = progress + (.62 - phase) * pierce / count
        line.setAttribute('stroke-dashoffset', String(1 - sewn))
        if (!media.matches && needle.current) {
          const p = line.getPointAtLength(length * sewn)
          const q = line.getPointAtLength(length * sewn + 2)
          const tilt = 18 + Math.max(-10, Math.min(10, (p.x - q.x) * 12))
          needle.current.setAttribute('transform', `translate(${p.x} ${p.y})`)
          needle.current.style.setProperty('--tilt', tilt + 'deg')
          needle.current.style.setProperty('--pierce', String(pierce))
        }
      }
      if (media.matches) return
      centers.forEach((center, i) => {
        const offset = y + innerHeight / 2 - center
        if (Math.abs(offset) < innerHeight * 1.3)
          chapters[i].style.setProperty('--shift', Math.max(-22, Math.min(22, offset * .045)) + 'px')
      })
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(draw) }
    function measure() {
      const top = story.getBoundingClientRect().top + window.scrollY
      const heights = chapters.map(ch => ch.getBoundingClientRect().height)
      centers = chapters.map((ch, i) => top + ch.offsetTop + heights[i] / 2)
      const d = pattern(track.clientWidth, heights)
      guide.current?.setAttribute('d', d)
      line.setAttribute('d', d)
      length = line.getTotalLength()
      count = Math.max(1, Math.round(length / 36))
      guide.current?.setAttribute('pathLength', String(count))
      start = top - innerHeight * .64
      span = Math.max(1, Math.min(track.clientHeight, document.documentElement.scrollHeight - innerHeight - start))
      last = -1
      schedule()
    }

    const reveal = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        target.classList.add('revealed')
        reveal.unobserve(target)
      }
    }, { rootMargin: '0px 0px -6%' })
    const resize = new ResizeObserver(measure)
    chapters.forEach(ch => { reveal.observe(ch); resize.observe(ch) })
    measure()
    addEventListener('scroll', schedule, { passive: true })
    addEventListener('resize', measure)
    media.addEventListener('change', measure)
    return () => {
      cancelAnimationFrame(frame)
      reveal.disconnect()
      resize.disconnect()
      removeEventListener('scroll', schedule)
      removeEventListener('resize', measure)
      media.removeEventListener('change', measure)
    }
  }, [])

  return <svg className="stitch-thread" ref={svg} aria-hidden="true" fill="none">
    <defs>
      <path ref={guide} id="chapter-seam" />
      <mask id="sewn-length" x="-50%" width="200%">
        <path ref={thread} className="strand" stroke="white" strokeWidth="12"
          pathLength="1" strokeDasharray="1" strokeDashoffset="1" />
      </mask>
    </defs>
    <use href="#chapter-seam" strokeDasharray=".055 .16" className="guide" />
    <RunningStitch path="#chapter-seam" mask="sewn-length" />
    <g className="stitch-needle" ref={needle}><g className="tool"><Needle /></g></g>
  </svg>
}
