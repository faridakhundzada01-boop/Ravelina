import { useEffect, useRef, useState } from 'react'
import '@fontsource-variable/cormorant-garamond'
import '@fontsource-variable/cormorant-garamond/wght-italic.css'
import '@fontsource-variable/manrope'
import { copy } from './atelier/copy'
import { Arrow, LookControls, looks, type LookProps, Monogram } from './atelier/Details'
import './landing.css'
import { Chapters } from './atelier/Chapters'
import { AccountView } from './atelier/AccountView'

export function Brand({ href = '/' }: { href?: string }) {
  return <a className="brand ravelina-brand" href={href}><Monogram />Ravelina</a>
}

function Hero({ t, studio, index, change }: LookProps & { studio: string }) {
  const portrait = useRef<HTMLDivElement>(null)
  const fabric = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const canTilt = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)')
    let frame = 0
    function move(e: PointerEvent) {
      if (!canTilt.matches || frame || scrollY > innerHeight) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const x = e.clientX / innerWidth - .5
        const y = e.clientY / innerHeight - .5
        portrait.current?.style.setProperty('transform', `translate3d(${x * 17}px,${y * 12}px,0)`)
        fabric.current?.style.setProperty('transform', `translate3d(${-x * 26}px,${-y * 18}px,0)`)
      })
    }
    window.addEventListener('pointermove', move)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
    }
  }, [])

  return <section className="cover dark" aria-labelledby="headline">
    <div className="silk" ref={fabric} />
    <div className={`cover-art art-${looks[index]}`} ref={portrait}>
      {looks.map((look, i) => <picture key={look} className={`plate ${look} ${i === index ? 'selected' : ''}`}>
        <source media="(max-width: 700px)" srcSet={`/atelier/${look}-sm.webp`} />
        <img src={`/atelier/${look}.webp`} alt="" fetchPriority={i === 0 ? 'high' : 'low'} />
      </picture>)}
      <a className="pinpoint fit" href="#form"><span>{t.fit}</span><i /></a>
      <a className="pinpoint drape" href="#fabric"><span key={index}>{t.fabrics[index]}</span><i /></a>
    </div>
    <div className="cover-copy">
      <div className="kicker">{t.label}</div>
      <h1 id="headline">{t.title} <em>{t.accent}</em></h1>
      <p>{t.intro}</p>
      <a className="ink-link enter-studio" href={studio}>{t.studio}<Arrow /></a>
    </div>
    <svg className="loose-thread" viewBox="0 0 720 160" preserveAspectRatio="none" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="twist">
          <stop stopColor="#872335"/><stop offset=".38" stopColor="#ad3042"/>
          <stop offset=".7" stopColor="#f1c28d"/><stop offset="1" stopColor="#a54246"/>
        </linearGradient>
      </defs>
      <path d="M0 8C218 -29 360 172 556 62C710 -24 440 14 589 76C660 106 720 85 720 160"
        stroke="url(#twist)" pathLength="1" />
    </svg>
    <div className="cover-base">
      <a href="#atelier" className="scroll-cue"><span><Arrow direction="down" /></span>{t.scroll}</a>
      <div className="cover-index">
        <span key={index} className="design">{t.designs[index]}</span>
        <LookControls t={t} index={index} change={change} />
      </div>
    </div>
  </section>
}

function currentLanguage() {
  return new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'az'
}

export function Landing() {
  const [lang, setLang] = useState<'az' | 'en'>(currentLanguage)
  const [index, change] = useState(0)
  const auth = location.pathname === '/sign-in' || location.pathname === '/sign-up'
  const t = copy[lang]
  const localized = (path: string) => lang === 'en' ? path + '?lang=en' : path
  const header = useRef<HTMLElement>(null)

  useEffect(() => {
    document.documentElement.lang = lang
    if (!auth) document.title = 'Ravelina — ' + t.label
  }, [lang, t, auth])
  useEffect(() => {
    if (auth) {
      const restore = () => setLang(currentLanguage())
      addEventListener('popstate', restore)
      return () => removeEventListener('popstate', restore)
    }
    const update = () => header.current?.classList.toggle('compact', scrollY > 36)
    update()
    addEventListener('scroll', update, { passive: true })
    return () => removeEventListener('scroll', update)
  }, [auth])

  const actions = <div className="landing-actions">
    <a className="ink-link sign-in" href={localized('/sign-in')}>{t.signIn}</a>
    <a className="ink-link landing-cta" href={localized('/sign-up')}>{t.signUp}</a>
  </div>

  return <div className="landing" id="top">
    {!auth && <a className="skip-link" href="#workspace">{t.skip}</a>}
    {!auth && !location.hash && <div className="opening" aria-hidden="true"><Monogram /></div>}
    <header ref={header} className={auth ? 'masthead dark account-bar' : 'masthead dark'}>
      {auth && <a className="home-link" href={localized('/')}><Arrow direction="left" />{t.home}</a>}
      <Brand href={localized('/')} />
      {!auth && <nav aria-label={t.label}>
        <a href="#atelier">{t.atelier}</a>
        <a href="#quiz">{t.quiz}</a>
        <a href="#wardrobe">{t.closet}</a>
      </nav>}
      <div className="header-tools">
        <div className="locale">
          <select aria-label={t.language} value={lang} onChange={event => {
            const next = event.target.value as 'az' | 'en'
            const url = new URL(location.href)
            if (next === 'en') url.searchParams.set('lang', 'en')
            else url.searchParams.delete('lang')
            history.replaceState(null, '', url)
            setLang(next)
          }}><option value="az">AZ</option><option value="en">EN</option></select>
        </div>
        {!auth && actions}
      </div>
    </header>
    {auth ? <AccountView t={t} studio={localized('/studio')} /> : <>
      <main id="workspace" tabIndex={-1}>
        <Hero t={t} index={index} change={change} studio={localized('/studio')} />
        <Chapters setup={localized('/onboarding')} t={t} index={index} change={change} />
      </main>
      <footer className="finale dark">
        <Monogram />
        <div className="kicker">Ravelina</div>
        <h2>{t.footer} <em>{t.ending}</em></h2>
        {actions}
        <div className="colophon"><Brand href={localized('/')} />
          <a href="#top">{t.back}<Arrow direction="up" /></a>
        </div>
      </footer>
    </>}
  </div>
}
