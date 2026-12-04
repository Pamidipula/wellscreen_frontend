import { useEffect, useState } from 'react'
import { fetchVitalsList, AuthError } from '../api/frappe'
import { checks, isAbnormal } from '../utils/vitals'
import VitalsForm from './VitalsForm'
import { ChevronDown } from './Icons'
import { useLang } from '../i18n/LanguageContext'

export default function VitalsPage({ search, onAuthError }) {
  const [vitals, setVitals] = useState(null)
  const [range, setRange] = useState('All Readings')
  const [showForm, setShowForm] = useState(false)
  const { t } = useLang()

  async function load() {
    try {
      setVitals(await fetchVitalsList())
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else console.error(err)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rows = (vitals ?? [])
    .filter((v) => range === 'All Readings' || isAbnormal(v))
    .filter((v) =>
      (v.patient_name || '').toLowerCase().includes(search.toLowerCase()),
    )

  return (
    <section className="panel">
      <div className="patients-toolbar">
        <h2 className="panel-title patients-title">{t('Vitals & Measurements')}</h2>
        <div className="chip-select">
          <select value={range} onChange={(e) => setRange(e.target.value)}>
            {['All Readings', 'Abnormal Only'].map((r) => (
              <option key={r} value={r}>{t(r)}</option>
            ))}
          </select>
          <ChevronDown />
        </div>
        <button type="button" className="btn-primary" onClick={() => setShowForm(true)}>
          {t('+ Record Vitals')}
        </button>
      </div>

      {vitals === null ? (
        <p className="empty">{t('Loading vitals & measurements…')}</p>
      ) : rows.length === 0 ? (
        <p className="empty">{t('No readings found')}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('Date')}</th>
                <th>{t('Time')}</th>
                <th>{t('Member')}</th>
                <th>{t('Temp (°C)')}</th>
                <th>{t('Pulse')}</th>
                <th>{t('RR')}</th>
                <th>{t('BP')}</th>
                <th>{t('Glucose')}</th>
                <th>{t('Height')}</th>
                <th>{t('Weight')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => (
                <tr key={v.name}>
                  <td>{v.signs_date}</td>
                  <td>{v.signs_time ? String(v.signs_time).slice(0, 5) : '—'}</td>
                  <td><strong>{v.patient_name}</strong></td>
                  <td className={checks.temperature(v) ? 'cell-bad' : ''}>
                    {v.temperature ?? '—'}
                  </td>
                  <td className={checks.pulse(v) ? 'cell-bad' : ''}>
                    {v.pulse ?? '—'}
                  </td>
                  <td className={checks.respiratory_rate(v) ? 'cell-bad' : ''}>
                    {v.respiratory_rate ?? '—'}
                  </td>
                  <td className={checks.bp(v) ? 'cell-bad' : ''}>
                    {v.bp_systolic || v.bp_diastolic
                      ? `${v.bp_systolic}/${v.bp_diastolic}`
                      : '—'}
                  </td>
                  <td className={checks.glucose(v) ? 'cell-bad' : ''}>
                    {v.glucose ?? '—'}
                  </td>
                  <td>{v.height || '—'}</td>
                  <td>{v.weight || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <VitalsForm
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false)
            load()
          }}
        />
      )}
    </section>
  )
}
