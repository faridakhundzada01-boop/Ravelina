import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Labels } from './copy'
import { Arrow } from './Details'
import { Embroidery } from './Embroidery'
import './account.css'

const routes = ['/sign-in', '/sign-up']
const activeTab = () => routes.indexOf(location.pathname)

export function AccountView({ t, studio }: { t: Labels, studio: string }) {
  const [tab, setTab] = useState(activeTab)
  const [tack, setTack] = useState(0)
  const [visible, setVisible] = useState(false)
  const [status, setStatus] = useState<'preview' | 'invalidEmail' | 'missingPassword' | 'pending'>('preview')
  const email = useRef<HTMLInputElement>(null)
  const password = useRef<HTMLInputElement>(null)
  const labels = t.account
  const actions = [t.signIn, labels.create]
  const [title, accent] = tab ? labels.join : labels.welcome
  const advance = () => setTack(n => n + 1)

  function selectMode(next: number) {
    setTab(next)
    setVisible(false)
    setStatus('preview')
    advance()
  }

  useEffect(() => {
    const back = () => selectMode(activeTab())
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  useEffect(() => {
    document.title = (tab ? labels.create : t.signIn) + ' — Ravelina'
  }, [tab, t])

  function switchTab(next: number) {
    if (next === tab) return
    history.pushState(null, '', routes[next] + location.search)
    selectMode(next)
  }

  // Preview only. Never serialize, persist or submit these fields.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!email.current?.validity.valid) {
      setStatus('invalidEmail')
      email.current?.focus()
    } else if (!password.current?.value) {
      setStatus('missingPassword')
      password.current?.focus()
    } else {
      password.current.value = ''
      setVisible(false)
      setStatus('pending')
    }
  }

  return <main className="account-view">
    <section className="access dark" aria-labelledby="account-title">
      <div className="access-inner">
        <div className="kicker">{t.label}</div>
        <h1 id="account-title" key={tab}>{title} <em>{accent}</em></h1>
        <div className="account-tabs" role="tablist" aria-label="Ravelina">
          {actions.map((label, i) => <button type="button" key={i} id={'mode-' + i}
            role="tab" aria-selected={tab === i} tabIndex={tab === i ? 0 : -1}
            aria-controls="account-panel" onClick={() => switchTab(i)}
            onKeyDown={e => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
              e.preventDefault()
              const next = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : 1 - i
              document.getElementById('mode-' + next)?.focus()
              switchTab(next)
            }}>{label}</button>)}
        </div>
        <div role="tabpanel" id="account-panel" aria-labelledby={'mode-' + tab}>
          <form onSubmit={submit} noValidate autoComplete="off" aria-describedby="access-status"
            onInput={() => setStatus('preview')}>
            <label htmlFor="access-email">{labels.email}</label>
            <div className="field-line">
              <input id="access-email" ref={email} type="email" required onFocus={advance}
                placeholder={labels.emailHint} aria-invalid={status === 'invalidEmail'} aria-describedby="access-status" />
            </div>
            <label htmlFor="access-password">{labels.password}</label>
            <div className="field-line">
              <input key={tab} id="access-password" ref={password} required onFocus={advance}
                type={visible ? 'text' : 'password'} placeholder="••••••••"
                aria-invalid={status === 'missingPassword'} aria-describedby="access-status" />
              <button type="button" aria-label={visible ? labels.hide : labels.show} onClick={() => setVisible(v => !v)}>
                <svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.4" fill="none" aria-hidden="true">
                  <path d="M1 12Q12-4 23 12Q12 28 1 12Z" /><circle cx="12" cy="12" r="3.25" />
                  {visible && <path d="M3 3l18 18" />}
                </svg>
              </button>
            </div>
            <p id="access-status" role="status">{labels[status]}</p>
            <button className="ink-link enter-studio" type="submit">{actions[tab]}<Arrow /></button>
          </form>
          {tab===1 && <a className="guest" href={studio.replace('/studio','/onboarding')}>
            {labels.setup}<Arrow /></a>}
          <a href={studio} className="guest">{labels.guest}<Arrow /></a>
        </div>
      </div>
    </section>
    <Embroidery labels={labels} tack={tack} />
  </main>
}
