import { useEffect, useState } from 'react'
import { fetchInpatients, getInpatient, AuthError } from '../api/frappe'
import { ChevronDown } from './Icons'
import { useLang } from '../i18n/LanguageContext'

const STATUSES = ['All Status', 'Admission Scheduled', 'Admitted', 'Discharge Scheduled', 'Discharged']

const fmtDateTime = (v) => (v ? String(v).slice(0, 16) : '—')

function InpatientDetail({ name, onClose }) {
  const [record, setRecord] = useState(null)
  const [error, setError] = useState('')
  const { t } = useLang()

  useEffect(() => {
    getInpatient(name)
      .then(setRecord)
      .catch((err) => setError(err.message))
  }, [name])

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h2 className="panel-title">{t('Inpatient Record')}</h2>
        {error && <p className="login-error">{error}</p>}
        {!record && !error ? (
          <p className="empty">{t('Loading…')}</p>
        ) : record && (
          <>
            <div className="detail-facts detail-facts-column">
              <span><strong>{t('Record')}:</strong> {record.name}</span>
              <span><strong>{t('Member')}:</strong> {record.patient_name} ({record.patient})</span>
              <span>
                <strong>{t('Status')}:</strong>{' '}
                <span className={`status status-${(record.status || '').toLowerCase().replace(/\s+/g, '-')}`}>
                  {t(record.status)}
                </span>
              </span>
              <span><strong>{t('Scheduled date')}:</strong> {record.scheduled_date || '—'}</span>
              <span><strong>{t('Admitted on')}:</strong> {fmtDateTime(record.admitted_datetime)}</span>
              <span><strong>{t('Discharged on')}:</strong> {fmtDateTime(record.discharge_datetime)}</span>
              {record.primary_practitioner && (
                <span><strong>{t('Wellness Practitioner')}:</strong> {record.primary_practitioner}</span>
              )}
              {record.medical_department && (
                <span><strong>{t('Department')}:</strong> {record.medical_department}</span>
              )}
              {record.company && <span><strong>{t('Company')}:</strong> {record.company}</span>}
            </div>
            <p className="detail-note">
              {t('Admissions and discharges are managed through Patient Encounters in Frappe Health.')}
            </p>
          </>
        )}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('Close')}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function InpatientPage({ search, onAuthError }) {
  const [records, setRecords] = useState(null)
  const [status, setStatus] = useState('All Status')
  const [selected, setSelected] = useState(null)
  const { t } = useLang()

  useEffect(() => {
    fetchInpatients()
      .then(setRecords)
      .catch((err) => {
        if (err instanceof AuthError) onAuthError()
        else console.error(err)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rows = (records ?? [])
    .filter((r) => status === 'All Status' || r.status === status)
    .filter((r) =>
      (r.patient_name || '').toLowerCase().includes(search.toLowerCase()),
    )

  return (
    <section className="panel">
      <div className="patients-toolbar">
        <h2 className="panel-title patients-title">{t('Inpatients')}</h2>
        <div className="chip-select">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{t(s)}</option>
            ))}
          </select>
          <ChevronDown />
        </div>
      </div>

      {records === null ? (
        <p className="empty">{t('Loading inpatient records…')}</p>
      ) : rows.length === 0 ? (
        <p className="empty">{t('No inpatient records found')}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('Record')}</th>
                <th>{t('Member')}</th>
                <th>{t('Status')}</th>
                <th>{t('Scheduled date')}</th>
                <th>{t('Admitted on')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className="row-click" onClick={() => setSelected(r.name)}>
                  <td>{r.name}</td>
                  <td><strong>{r.patient_name}</strong></td>
                  <td>
                    <span className={`status status-${(r.status || '').toLowerCase().replace(/\s+/g, '-')}`}>
                      {t(r.status)}
                    </span>
                  </td>
                  <td>{r.scheduled_date || '—'}</td>
                  <td>{fmtDateTime(r.admitted_datetime)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <InpatientDetail name={selected} onClose={() => setSelected(null)} />
      )}
    </section>
  )
}
