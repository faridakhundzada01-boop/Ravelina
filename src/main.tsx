import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import './editorial.css'
import { Landing } from './Landing'

const Salon = lazy(() => import('./salon/Salon').then(({ Salon }) => ({ default: Salon })))
const routes = ['/my-design', '/studio', '/analysis', '/onboarding']

createRoot(document.getElementById('root')!).render(
  routes.includes(location.pathname)
    ? <Suspense fallback={<div className="ravelina-boot" aria-hidden="true"><img src="/ravelina.svg" alt="" width="80" height="84" /></div>}><Salon /></Suspense>
    : <Landing />
)
