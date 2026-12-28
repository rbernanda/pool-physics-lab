import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/space-grotesk'
import '@/app/tokens.css'
import '@/app/style.css'
import { App } from '@/app/app'
import { getLocale, subscribeLocale } from '@/shared/i18n'
import { loadShotLink } from '@/state/lab-store'

document.documentElement.lang = getLocale()
subscribeLocale((locale) => {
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
