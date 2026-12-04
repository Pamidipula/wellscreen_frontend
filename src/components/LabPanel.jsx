import { useState } from 'react'
import { SearchIcon } from './Icons'
import { useLang } from '../i18n/LanguageContext'

export default function LabPanel({ labs }) {
  const [q, setQ] = useState('')
  const { t } = useLang()

  const rows = labs.filter(
    (l) =>
      (l.patient_name || '').toLowerCase().includes(q.toLowerCase()) ||
      (l.template || '').toLowerCase().includes(q.toLowerCase()) ||
      (l.lab_test_name || '').toLowerCase().includes(q.toLowerCase()),
  )

  return (
    <section className="panel">
      <h2 className="panel-title">{t('Lab Tests')}</h2>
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
          {rows.map((l) => (
            <li key={l.name} className="alert-item">
              <div className="alert-head">
                <strong>{l.patient_name}</strong>
                <span className={`status status-${(l.status || '').toLowerCase()}`}>
                  {t(l.status)}
                </span>
              </div>
              <div className="alert-sub">
                {l.lab_test_name || l.template}
                {l.result_date ? ` · ${l.result_date}` : ''}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
