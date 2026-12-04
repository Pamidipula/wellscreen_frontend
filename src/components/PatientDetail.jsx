import { useEffect, useState } from 'react'
import { fetchPatientRecords } from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

function age(dob) {
  if (!dob) return null
  const diff = Date.now() - new Date(dob).getTime()
  return Math.floor(diff / (365.25 * 24 * 3600 * 1000))
}

export default function PatientDetail({ patient, onBack, onEdit }) {
  const [records, setRecords] = useState(null)
  const { t } = useLang()

  useEffect(() => {
    let cancelled = false
    fetchPatientRecords(patient.name)
      .then((r) => { if (!cancelled) setRecords(r) })
      .catch((err) => console.error(err))
    return () => { cancelled = true }
  }, [patient.name])

  const years = age(patient.dob)

  return (
    <section className="panel">
      <div className="detail-head">
        <button type="button" className="btn-secondary" onClick={onBack}>
          {t('← Back')}
        </button>
        <h2 className="panel-title detail-title">
          <span className="detail-kicker">{t('Wellness Profile')}</span>
          {patient.patient_name}
        </h2>
        <button type="button" className="btn-primary" onClick={onEdit}>
          {t('Edit')}
        </button>
      </div>

      <div className="detail-facts">
        <span><strong>{t('ID')}:</strong> {patient.name}</span>
        <span><strong>{t('Gender')}:</strong> {patient.sex ? t(patient.sex) : '—'}</span>
        <span><strong>{t('DOB')}:</strong> {patient.dob || '—'}{years != null ? ` (${years} ${t('yrs')})` : ''}</span>
        <span><strong>{t('Blood group')}:</strong> {patient.blood_group || '—'}</span>
        <span><strong>{t('Mobile')}:</strong> {patient.mobile || '—'}</span>
        <span><strong>{t('Email')}:</strong> {patient.email || '—'}</span>
        <span>
          <strong>{t('Status')}:</strong>{' '}
          <span className={`status status-${(patient.status || '').toLowerCase()}`}>
            {patient.status ? t(patient.status) : '—'}
          </span>
        </span>
      </div>

      {!records ? (
        <p className="empty">{t('Loading health records…')}</p>
      ) : (
        <div className="detail-grid">
          <div>
            <h3 className="detail-sub">{t('Vitals & Measurements')}</h3>
            {records.vitals.length === 0 ? (
              <p className="empty">{t('No health records')}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>{t('Date')}</th><th>{t('Temp (°C)')}</th><th>{t('Pulse')}</th><th>{t('RR')}</th><th>{t('BP')}</th><th>{t('Glucose')}</th></tr>
                  </thead>
                  <tbody>
                    {records.vitals.map((v) => (
                      <tr key={v.name}>
                        <td>{v.signs_date}</td>
                        <td>{v.temperature}</td>
                        <td>{v.pulse}</td>
                        <td>{v.respiratory_rate}</td>
                        <td>{v.bp_systolic}/{v.bp_diastolic}</td>
                        <td>{v.glucose ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <h3 className="detail-sub">{t('Appointments')}</h3>
            {records.appointments.length === 0 ? (
              <p className="empty">{t('No health records')}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>{t('Date')}</th><th>{t('Time')}</th><th>{t('Wellness Practitioner')}</th><th>{t('Status')}</th></tr>
                  </thead>
                  <tbody>
                    {records.appointments.map((a) => (
                      <tr key={a.name}>
                        <td>{a.appointment_date}</td>
                        <td>{String(a.appointment_time).slice(0, 5)}</td>
                        <td>{a.practitioner_name}</td>
                        <td>
                          <span className={`status status-${(a.status || '').toLowerCase().replace(/\s+/g, '-')}`}>
                            {t(a.status)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <h3 className="detail-sub">{t('Lab Tests')}</h3>
            {records.labs.length === 0 ? (
              <p className="empty">{t('No health records')}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>{t('Test')}</th><th>{t('Status')}</th><th>{t('Result date')}</th></tr>
                  </thead>
                  <tbody>
                    {records.labs.map((l) => (
                      <tr key={l.name}>
                        <td>{l.template}</td>
                        <td>
                          <span className={`status status-${(l.status || '').toLowerCase()}`}>
                            {t(l.status)}
                          </span>
                        </td>
                        <td>{l.result_date || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
