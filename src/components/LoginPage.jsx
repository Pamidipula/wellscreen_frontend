import { useState } from 'react'
import { login, registerPatientAccount, saveRegistrationMobile } from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'
import logo from '../assets/bps-logo.png'

const EMPTY_REGISTER = {
  first_name: '',
  last_name: '',
  sex: 'Male',
  dob: '',
  email: '',
  mobile: '',
  password: '',
  confirm: '',
}

export default function LoginPage({ onLogin }) {
  const [mode, setMode] = useState('login')
  const [usr, setUsr] = useState('john.wellness@example.com')
  const [pwd, setPwd] = useState('Dummy@12345')
  const [form, setForm] = useState(EMPTY_REGISTER)
  const [error, setError] = useState('')
  const [errorDetail, setErrorDetail] = useState('')
  const [busy, setBusy] = useState(false)
  const { t, lang, setLang } = useLang()

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  function report(message, detail = '') {
    setError(message)
    setErrorDetail(detail)
  }

  function showLogin(next = {}) {
    if (next.usr != null) setUsr(next.usr)
    if (next.pwd != null) setPwd(next.pwd)
    setMode('login')
    report(next.error || '', next.errorDetail || '')
  }

  async function submit(e) {
    e.preventDefault()
    if (!usr.trim() || !pwd) {
      report('Enter your username and password')
      return
    }
    setBusy(true)
    report('')
    try {
      const fullName = await login(usr.trim(), pwd)
      onLogin(fullName)
    } catch (err) {
      // Keep the English message so the visible text follows the language toggle.
      report(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function submitRegister(e) {
    e.preventDefault()
    const first = form.first_name.trim()
    const email = form.email.trim()
    if (!first) {
      report('First name is required')
      return
    }
    if (!email) {
      report('Email is required')
      return
    }
    if (!form.password) {
      report('Password is required')
      return
    }
    if (form.password !== form.confirm) {
      report('Passwords do not match')
      return
    }
    setBusy(true)
    report('')
    const account = { ...form, first_name: first, email }
    try {
      const result = await registerPatientAccount(account)
      if (result.existing) {
        showLogin({
          usr: email,
          pwd: '',
          error: 'This email is already registered. Sign in.',
        })
        return
      }
      const fullName = await login(email, form.password)
      if (form.mobile.trim()) {
        try {
          await saveRegistrationMobile(account)
        } catch (err) {
          showLogin({
            usr: email,
            pwd: form.password,
            error: 'Your account is ready, but the mobile number was not saved.',
            errorDetail: err.message,
          })
          return
        }
      }
      onLogin(fullName)
    } catch (err) {
      report(err.message)
    } finally {
      setBusy(false)
    }
  }

  const alert = error ? (
    <p className="login-error" role="alert">
      {t(error)}{errorDetail ? ` ${errorDetail}` : ''}
    </p>
  ) : null

  const language = (
    <div className="login-lang">
      <div className="lang-toggle" role="group" aria-label={t('Language')}>
        <button
          type="button"
          className={lang === 'th' ? 'active' : ''}
          onClick={() => setLang('th')}
        >
          ไทย
        </button>
        <button
          type="button"
          className={lang === 'en' ? 'active' : ''}
          onClick={() => setLang('en')}
        >
          EN
        </button>
      </div>
    </div>
  )

  return (
    <div className="login-page">
      {language}
      {mode === 'login' ? (
        <form className="login-card" onSubmit={submit} noValidate>
          <div className="brand login-brand">
            <img src={logo} alt="BPS Tech" className="brand-mark" />
          </div>

          <h1 className="login-title">{t('Health Passport')}</h1>
          <p className="login-sub">{t('Sign in to your dashboard')}</p>

          <label className="field">
            <span>{t('Username')}</span>
            <input
              type="text"
              autoComplete="username"
              placeholder={t('e.g. Administrator')}
              value={usr}
              onChange={(e) => setUsr(e.target.value)}
              autoFocus
            />
          </label>

          <label className="field">
            <span>{t('Password')}</span>
            <input
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={pwd}
              onChange={(e) => setPwd(e.target.value)}
            />
          </label>

          {alert}

          <button className="login-btn" type="submit" disabled={busy}>
            {busy ? t('Signing in…') : t('Sign In')}
          </button>

          <p className="login-switch">
            <button
              type="button"
              onClick={() => {
                setMode('register')
                report('')
              }}
            >
              {t('Create an account')}
            </button>
          </p>

          <p className="login-foot">{t('Powered by BPS / Health Passport')}</p>
        </form>
      ) : (
        <form className="login-card register" onSubmit={submitRegister} noValidate>
          <div className="brand login-brand">
            <img src={logo} alt="BPS Tech" className="brand-mark" />
          </div>

          <h1 className="login-title">{t('Create your account')}</h1>
          <p className="login-sub">{t('Register as a patient to open your health record')}</p>

          <div className="form-grid">
            <label className="field">
              <span>{t('First name *')}</span>
              <input
                value={form.first_name}
                onChange={set('first_name')}
                autoComplete="given-name"
                autoFocus
              />
            </label>
            <label className="field">
              <span>{t('Last name')}</span>
              <input
                value={form.last_name}
                onChange={set('last_name')}
                autoComplete="family-name"
              />
            </label>
            <label className="field">
              <span>{t('Gender *')}</span>
              <select value={form.sex} onChange={set('sex')}>
                {['Male', 'Female', 'Other'].map((s) => (
                  <option key={s} value={s}>{t(s)}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{t('Date of birth')}</span>
              <input type="date" value={form.dob} onChange={set('dob')} autoComplete="bday" />
            </label>
            <label className="field">
              <span>{t('Email *')}</span>
              <input
                type="email"
                value={form.email}
                onChange={set('email')}
                autoComplete="email"
              />
            </label>
            <label className="field">
              <span>{t('Mobile')}</span>
              <input
                value={form.mobile}
                onChange={set('mobile')}
                autoComplete="tel"
                inputMode="tel"
              />
            </label>
            <label className="field">
              <span>{t('Password *')}</span>
              <input
                type="password"
                value={form.password}
                onChange={set('password')}
                autoComplete="new-password"
              />
            </label>
            <label className="field">
              <span>{t('Confirm password')}</span>
              <input
                type="password"
                value={form.confirm}
                onChange={set('confirm')}
                autoComplete="new-password"
              />
            </label>
          </div>

          {alert}

          <button className="login-btn" type="submit" disabled={busy}>
            {busy ? t('Creating account…') : t('Create account')}
          </button>

          <p className="login-switch">
            <button type="button" onClick={() => showLogin()}>
              {t('Already have an account? Sign in')}
            </button>
          </p>

          <p className="login-foot">{t('Powered by BPS / Health Passport')}</p>
        </form>
      )}
    </div>
  )
}
