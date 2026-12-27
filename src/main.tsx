import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/space-grotesk'
import './style.css'
import { App } from './App'
import { useLocale } from './i18n'

document.documentElement.lang = useLocale.getState()
useLocale.subscribe((locale) => {
  document.documentElement.lang = locale
})
createRoot(document.getElementById('root')!).render(<App />)
