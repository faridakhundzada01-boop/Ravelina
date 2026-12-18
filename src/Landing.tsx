import { useEffect, useRef, useState } from 'react'
import './landing.css'

const translations = {
  az: {
    signIn: 'Daxil ol', signUp: 'Qeydiyyatdan keç', studio: 'Studiyanı sına',
    headline: 'Stilini özün biç.', intro: 'Qarderobuna yeni bir parçanın necə yaraşacağını əvvəlcədən gör.',
    discover: 'Studiyanı kəşf et', footer: 'Növbəti görünüşünü burada qur.',
    unavailable: 'Hesab funksiyaları növbəti mərhələdə açılacaq. Bu arada studiyanı sına.',
    home: 'Ana səhifə',
    features: [
      ['Geyimi öncədən gör', 'Öz şəklini və geyimin fotosunu seç. Studiya ilkin görünüşü göstərir.'],
      ['Rəngləri bir araya gətir', 'Geyimin rəngini istinad rəngi ilə müqayisə et və uyğunluğu yoxla.'],
      ['Gününə uyğun geyin', 'Havanı və tədbiri seç. Görünüşü tamamlamaq üçün tövsiyə al.'],
    ],
  },
  en: {
    signIn: 'Sign in', signUp: 'Sign up', studio: 'Try the studio',
    headline: 'Make it your style.', intro: 'See how a new piece could work with your wardrobe before you wear it.',
    discover: 'Explore the studio', footer: 'Put together your next look.',
    unavailable: 'Accounts will open in the next phase. You can try the studio in the meantime.',
    home: 'Home',
    features: [
      ['Preview a piece', 'Choose your photo and an image of the garment. The studio creates an illustrative preview.'],
      ['Bring colors together', 'Compare the garment with a reference color and see how well they work together.'],
      ['Dress for the day', 'Select the weather and occasion for suggestions on how to complete the look.'],
    ],
  },
}

export function Brand({ href = '/' }: { href?: string }) {
  return <a className="brand ravelina-brand" href={href}><img src="/ravelina.svg" alt="" width="40" height="40" />Ravelina</a>
}

export function Landing() {
  const [lang, setLang] = useState<'az' | 'en'>(new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'az')
  const auth = location.pathname === '/sign-in' || location.pathname === '/sign-up'
  const copy = translations[lang]
  const localized = (path: string) => lang === 'en' ? path + '?lang=en' : path
  const story = useRef<HTMLElement>(null)
  const thread = useRef<SVGPathElement>(null)
  const needle = useRef<SVGPathElement>(null)

  useEffect(() => { document.documentElement.lang = lang }, [lang])
  useEffect(() => {
    if (!story.current) return
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    const draw = () => {
      frame = 0
      const rect = story.current?.getBoundingClientRect()
      if (!rect) return
      const progress = media.matches ? 1 : Math.min(1, Math.max(0, (innerHeight * .68 - rect.top) / rect.height))
      thread.current?.setAttribute('stroke-dashoffset', String(1 - progress))
      needle.current?.setAttribute('transform', `translate(0 ${100 * progress})`)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw) }
    const resize = new ResizeObserver(schedule)
    resize.observe(story.current)
    draw()
    addEventListener('scroll', schedule, { passive: true })
    addEventListener('resize', schedule)
    media.addEventListener('change', schedule)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      removeEventListener('scroll', schedule)
      removeEventListener('resize', schedule)
      media.removeEventListener('change', schedule)
    }
  }, [])

  const actions = <div className="landing-actions">
    <a href={localized('/sign-in')}>{copy.signIn}</a>
    <a className="landing-cta" href={localized('/sign-up')}>{copy.signUp}</a>
  </div>

  return <div className="shell landing">
    <header><Brand href={localized('/')} />
      {actions}
      <select aria-label={lang === 'az' ? 'Dil' : 'Language'} value={lang} onChange={event => {
        const next = event.target.value as 'az' | 'en'
        const url = new URL(location.href)
        if (next === 'en') url.searchParams.set('lang', 'en')
        else url.searchParams.delete('lang')
        history.replaceState(null, '', url)
        setLang(next)
      }}><option value="az">AZ</option><option value="en">EN</option></select>
    </header>
    {auth ? <main className="landing-hero">
      <h1>{location.pathname === '/sign-in' ? copy.signIn : copy.signUp}</h1>
      <p>{copy.unavailable}</p><a href={localized('/studio')}>{copy.studio}</a>
      <a href={localized('/')}>{copy.home}</a>
    </main> : <>
      <main>
        <section className="landing-hero">
          <svg className="intro-thread" viewBox="0 0 64 64" aria-hidden="true">
            <path pathLength="1" d="M19 53V12h12c18 0 18 21 0 21H19m12 0c7 0 12 7 15 13 3 6 8 8 13 4" />
          </svg>
          <h1>{copy.headline}</h1><p>{copy.intro}</p>
          <a href="#atelier">{copy.discover} <span aria-hidden="true">↓</span></a>
        </section>
        <section className="stitch-story" id="atelier" ref={story} aria-label={copy.discover}>
          <div className="stitch-track" aria-hidden="true">
            <svg className="stitch-thread" viewBox="0 0 24 100" preserveAspectRatio="none">
              <path className="stitch-guide" d="M12 0V100" />
              <path ref={thread} pathLength="1" strokeDasharray="1" d="M12 0V100" />
            </svg>
            <svg className="stitch-needle" viewBox="0 0 24 100" preserveAspectRatio="none">
              <path ref={needle} d="M12 0l3-3m-2 2 2-2" />
            </svg>
          </div>
          {copy.features.map(([title, text]) => <article className="stitch-feature" key={title}><h2>{title}</h2><p>{text}</p></article>)}
        </section>
      </main>
      <footer className="landing-footer"><h2>{copy.footer}</h2>{actions}<a href={localized('/studio')}>{copy.studio}</a></footer>
    </>}
  </div>
}
