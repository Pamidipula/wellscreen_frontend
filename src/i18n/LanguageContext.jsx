import { createContext, useContext, useEffect, useState } from 'react'
import { th } from './th'

const LanguageContext = createContext({ lang: 'en', setLang: () => {}, t: (s) => s })

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(
    () => localStorage.getItem('bps-wellscreen-lang') || 'en',
  )

  function applyLang(next) {
    document.documentElement.lang = next === 'th' ? 'th' : 'en'
  }

  function setLang(next) {
    localStorage.setItem('bps-wellscreen-lang', next)
    applyLang(next)
    setLangState(next)
  }

  useEffect(() => {
    applyLang(lang)
  }, [lang])

  // English strings are the keys; missing Thai entries fall back to English.
  const t = (s) => (lang === 'th' ? th[s] ?? s : s)

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export const useLang = () => useContext(LanguageContext)
