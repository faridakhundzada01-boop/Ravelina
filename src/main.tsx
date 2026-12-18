import { createRoot } from 'react-dom/client'
import './style.css'
import './editorial.css'
import { Landing } from './Landing'
import { Salon, routes } from './salon/Salon'

createRoot(document.getElementById('root')!).render(
  routes.includes(location.pathname) ? <Salon /> : <Landing />
)
