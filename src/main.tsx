import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/space-grotesk'
import './style.css'
import { App } from './App'
import { useLocale } from './i18n'
import { loadShotLink } from './store'

document.documentElement.lang = useLocale.getState()
useLocale.subscribe((locale) => {
  document.documentElement.lang = locale
})
loadShotLink(location.hash)
window.addEventListener('hashchange', () => {
  if (loadShotLink(location.hash)) {
    for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog[open]'))
      dialog.close()
    window.scrollTo(0, 0)
  }
})
createRoot(document.getElementById('root')!).render(<App />)
