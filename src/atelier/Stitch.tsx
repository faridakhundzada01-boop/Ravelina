import { useEffect, useRef } from 'react'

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
    let centers: number[] = []
    let last = -1

    function draw() {
      frame = 0
      const y = window.scrollY
      const progress = media.matches ? 1 : Math.min(1, Math.max(0, (y - start) / span))
      if (progress !== last) {
        last = progress
        line.setAttribute('stroke-dashoffset', String(1 - progress))
        const p = line.getPointAtLength(length * progress)
        const q = line.getPointAtLength(length * progress + 2)
        const angle = Math.atan2(p.x - q.x, q.y - p.y) * 180 / Math.PI
        needle.current?.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${angle})`)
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
    <path ref={guide} strokeDasharray="2 6" className="guide" />
    <path ref={thread} className="strand" pathLength="1" strokeDasharray="1" strokeDashoffset="1" />
    <g className="stitch-needle" ref={needle}>
      <ellipse cy="13" rx="1.8" ry="15" />
      <circle className="aura" r="9" />
      <circle r="3.5" />
    </g>
  </svg>
}
