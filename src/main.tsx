import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/fraunces'
import '@/app/tokens.css'
import '@/app/style.css'
import { App } from '@/app/app'
import { getLocale, subscribeLocale } from '@/shared/i18n'
import { applyTheme, getTheme } from '@/shared/theme'
import { loadShotLink } from '@/state/lab-store'

applyTheme(getTheme())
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
