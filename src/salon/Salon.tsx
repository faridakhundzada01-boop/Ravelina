import { useEffect, useRef, useState } from 'react'
import { Brand } from '../Landing'
import { Arrow } from '../atelier/Details'
import { restoreLook, saveLook } from './session'
import { useAvatar } from './useAvatar'
import { initial } from './model'
import { Design } from './Design'
import { Studio } from './Studio'
import { Analysis } from './Analysis'
import './salon.css'

export const routes = ['/my-design', '/studio', '/analysis', '/onboarding']
const english = () => new URLSearchParams(location.search).get('lang') === 'en'

export function Salon() {
  const [path, route] = useState(location.pathname)
  const [en, language] = useState(english)
  const [look, update] = useState(restoreLook)
  const reconstruction = useAvatar(look)
  useEffect(()=>saveLook(look),[look])
  const [session, reset] = useState(0)
  const main = useRef<HTMLElement>(null)
  const t = (az: string, eng: string) => en ? eng : az
  const url = (to: string, useEnglish = en) => to + (useEnglish ? '?lang=en' : '')
  const names = [t('Ana səhifə','Home'), t('Mənim dizaynım','My design'), t('Studiya','Studio'), t('Təhlil','Analysis'),t('İlk addım','Get started')]
  const step = routes.indexOf(path)
  const Page = [Design, Studio, Analysis, Design][step]
  useEffect(() => {
    const restore = () => { route(location.pathname); language(english()) }
    addEventListener('popstate', restore)
    return () => removeEventListener('popstate', restore)
  }, [])
  useEffect(() => {
    document.documentElement.lang = en ? 'en' : 'az'
    document.title = names[step + 1] + ' · Ravelina'
  }, [step, en])
  const link = (to: string, cta = false) =>
    <a key={to} href={url(to)} aria-current={to === path ? 'page' : undefined}
      className={cta ? 'ink-link advance' : undefined} onClick={e => {
        if (to === '/' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
        e.preventDefault()
        const pending = main.current?.querySelector<HTMLInputElement>('.product[aria-busy=true] input')
        if (cta && pending) { pending.focus(); return }
        if (cta && main.current?.querySelector<HTMLInputElement>('.measure-grid :invalid, .product :invalid')?.reportValidity() === false) return
        if (path !== to) history.pushState(null, '', url(to))
        route(to)
        window.scrollTo({ top: 0, behavior: 'instant' })
        main.current?.focus({ preventScroll: true })
      }}>{cta ? <>{to === '/analysis' ? t('Təhlilə keç','View analysis') :
        to === '/my-design' ? names[1] : path === '/analysis' ? t('Studiyaya qayıt','Back to studio') : t('Studiyaya keç','Enter studio')}<Arrow /></>
        : names[routes.indexOf(to) + 1]}</a>

  return <div className="landing salon">
    <a className="skip-link" href="#workspace">{t('Məzmuna keç','Skip to content')}</a>
    <header className="salon-nav dark">
      <Brand href={url('/')} />
      <nav>{['/', ...routes.slice(0,3)].map(to => link(to))}</nav>
      <div className="languages" role="group" aria-label={t('Dil','Language')}>
        {['AZ','EN'].map((label, i) => <button key={label} aria-label={label} aria-pressed={en === !!i}
          onClick={() => { language(!!i); history.replaceState(null, '', url(path, !!i)) }}>{label}</button>)}
      </div>
    </header>
    <main id="workspace" ref={main} tabIndex={-1}>
      <Page reconstruction={reconstruction} key={path+session} look={look} t={t} set={patch => update(old => ({ ...old, ...(typeof patch === 'function' ? patch(old) : patch) }))} next={to => link(to,true)} />
    </main>
    <div className="session-strip">{t('Ayarlar bu vərəqdə qalır. Yenilədikdə fotolar və model cihazın yaddaşından silinir.',
      'Settings stay in this tab. Reloading clears local photos and the 3D asset.')}
      <button onClick={()=>{ if (window.confirm(t('Bütün ölçülər və fotolar silinsin?','Clear all details and photos?'))) {
        reconstruction.clear()
        update(initial)
        reset(n=>n+1)
        main.current?.focus()
      } }}>{t('Məlumatları sil','Clear session')}</button>
    </div>
  </div>
}
