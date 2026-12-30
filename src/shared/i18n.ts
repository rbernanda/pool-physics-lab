import { useSyncExternalStore } from 'react'
import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import idCommon from '@/locales/id/common.json'
import idApp from '@/locales/id/app.json'
import idTable from '@/locales/id/table.json'
import idPrediction from '@/locales/id/prediction.json'
import idPractice from '@/locales/id/practice.json'
import idZone from '@/locales/id/zone.json'
import idGhost from '@/locales/id/ghost.json'
import idPlayback from '@/locales/id/playback.json'
import idDebug from '@/locales/id/debug.json'
import idLibrary from '@/locales/id/library.json'
import idSharing from '@/locales/id/sharing.json'
import idDeflection from '@/locales/id/deflection.json'
import idValidation from '@/locales/id/validation.json'
import idVideo from '@/locales/id/video.json'
import idCurriculum from '@/locales/id/curriculum.json'
import idLab from '@/locales/id/lab.json'
import enCommon from '@/locales/en/common.json'
import enApp from '@/locales/en/app.json'
import enTable from '@/locales/en/table.json'
import enPrediction from '@/locales/en/prediction.json'
import enPractice from '@/locales/en/practice.json'
import enZone from '@/locales/en/zone.json'
import enGhost from '@/locales/en/ghost.json'
import enPlayback from '@/locales/en/playback.json'
import enDebug from '@/locales/en/debug.json'
import enLibrary from '@/locales/en/library.json'
import enSharing from '@/locales/en/sharing.json'
import enDeflection from '@/locales/en/deflection.json'
import enValidation from '@/locales/en/validation.json'
import enVideo from '@/locales/en/video.json'
import enCurriculum from '@/locales/en/curriculum.json'
import enLab from '@/locales/en/lab.json'

export type Locale = 'id' | 'en'
const storageKey = 'pool-physics-lab:language'

export const defaultNS = 'app'
export const resources = {
  id: {
    common: idCommon,
    app: idApp,
    table: idTable,
    prediction: idPrediction,
    practice: idPractice,
    zone: idZone,
    ghost: idGhost,
    playback: idPlayback,
    debug: idDebug,
    library: idLibrary,
    sharing: idSharing,
    deflection: idDeflection,
    validation: idValidation,
    video: idVideo,
    curriculum: idCurriculum,
    lab: idLab,
  },
  en: {
    common: enCommon,
    app: enApp,
    table: enTable,
    prediction: enPrediction,
    practice: enPractice,
    zone: enZone,
    ghost: enGhost,
    playback: enPlayback,
    debug: enDebug,
    library: enLibrary,
    sharing: enSharing,
    deflection: enDeflection,
    validation: enValidation,
    video: enVideo,
    curriculum: enCurriculum,
    lab: enLab,
  },
} as const

function savedLanguage(): Locale {
  try {
    return localStorage.getItem(storageKey) === 'en' ? 'en' : 'id'
  } catch {
    return 'id'
  }
}

void i18next.use(initReactI18next).init({
  lng: savedLanguage(),
  fallbackLng: 'id',
  defaultNS,
  resources,
  initAsync: false,
  returnNull: false,
  interpolation: { escapeValue: false },
})

export const i18n = i18next

export function getLocale(): Locale {
  return i18n.language === 'en' ? 'en' : 'id'
}

export function subscribeLocale(listener: (locale: Locale) => void) {
  const onChange = () => listener(getLocale())
  i18n.on('languageChanged', onChange)
  return () => {
    i18n.off('languageChanged', onChange)
  }
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, getLocale)
}

export function setLocale(locale: Locale) {
  void i18n.changeLanguage(locale)
  try {
    localStorage.setItem(storageKey, locale)
  } catch {
    // The selection still applies to this session.
  }
}
