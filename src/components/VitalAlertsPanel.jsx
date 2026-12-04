import { useState } from 'react'
import { SearchIcon } from './Icons'
import { isAbnormal, checks } from '../utils/vitals'
import { useLang } from '../i18n/LanguageContext'

export default function VitalAlertsPanel({ vitals }) {
  const [q, setQ] = useState('')
  const { t } = useLang()

  const rows = vitals
    .filter(isAbnormal)
    .filter((v) => v.patient_name.toLowerCase().includes(q.toLowerCase()))

  return (
    <section className="panel">
      <h2 className="panel-title">{t('Vitals Alerts')}</h2>
      <label className="search-box panel-search">
        <SearchIcon />
        <input
          placeholder={t('Search events')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>

      {rows.length === 0 ? (
        <p className="empty">{t('No events found')}</p>
      ) : (
        <ul className="alert-list">
          {rows.map((v) => (
            <li key={v.name} className="alert-item">
              <div className="alert-head">
                <strong>{v.patient_name}</strong>
                <span className="alert-time">
                  {v.signs_date} {String(v.signs_time).slice(0, 5)}
                </span>
              </div>
              <div className="alert-metrics">
                <span className={checks.temperature(v) ? 'bad' : ''}>
                  {v.temperature}°C
                </span>
                <span className={checks.pulse(v) ? 'bad' : ''}>
                  {v.pulse} bpm
                </span>
                <span className={checks.respiratory_rate(v) ? 'bad' : ''}>
                  RR {v.respiratory_rate}
                </span>
                <span className={checks.bp(v) ? 'bad' : ''}>
                  {v.bp_systolic}/{v.bp_diastolic}
                </span>
                {v.glucose != null && v.glucose !== '' && (
                  <span className={checks.glucose(v) ? 'bad' : ''}>
                    {v.glucose} mg/dL
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
