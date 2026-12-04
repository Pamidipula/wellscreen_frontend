import { useEffect, useState } from 'react'
import { fetchPatients, AuthError } from '../api/frappe'
import PatientForm from './PatientForm'
import PatientDetail from './PatientDetail'
import { ChevronDown } from './Icons'
import { useLang } from '../i18n/LanguageContext'

export default function PatientsPage({ search, onAuthError }) {
  const [patients, setPatients] = useState(null)
  const [status, setStatus] = useState('All Status')
  const [selected, setSelected] = useState(null)
  const [formPatient, setFormPatient] = useState(undefined) // undefined = closed, null = new
  const { t } = useLang()

  async function load() {
    try {
      const rows = await fetchPatients()
      setPatients(rows)
      // Keep an open detail view in sync after edits.
      setSelected((sel) => sel && (rows.find((p) => p.name === sel.name) ?? sel))
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else console.error(err)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rows = (patients ?? [])
    .filter((p) => status === 'All Status' || p.status === status)
    .filter(
      (p) =>
        (p.patient_name || '').toLowerCase().includes(search.toLowerCase()) ||
        (p.name || '').toLowerCase().includes(search.toLowerCase()) ||
        (p.mobile || '').includes(search),
    )

  if (selected) {
    return (
      <>
        <PatientDetail
          patient={selected}
          onBack={() => setSelected(null)}
          onEdit={() => setFormPatient(selected)}
        />
        {formPatient !== undefined && (
          <PatientForm
            patient={formPatient}
            onClose={() => setFormPatient(undefined)}
            onSaved={() => {
              setFormPatient(undefined)
              load()
            }}
          />
        )}
      </>
    )
  }

  return (
    <section className="panel">
      <div className="patients-toolbar">
        <h2 className="panel-title patients-title">{t('Members')}</h2>
        <div className="chip-select">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {['All Status', 'Active', 'Disabled'].map((s) => (
              <option key={s} value={s}>{t(s)}</option>
            ))}
          </select>
          <ChevronDown />
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => setFormPatient(null)}
        >
          {t('+ New Member')}
        </button>
      </div>

      {patients === null ? (
        <p className="empty">{t('Loading members…')}</p>
      ) : rows.length === 0 ? (
        <p className="empty">{t('No members found')}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('ID')}</th>
                <th>{t('Name')}</th>
                <th>{t('Gender')}</th>
                <th>{t('DOB')}</th>
                <th>{t('Mobile')}</th>
                <th>{t('Blood group')}</th>
                <th>{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr
                  key={p.name}
                  className="row-click"
                  onClick={() => setSelected(p)}
                >
                  <td>{p.name}</td>
                  <td><strong>{p.patient_name}</strong></td>
                  <td>{p.sex ? t(p.sex) : '—'}</td>
                  <td>{p.dob || '—'}</td>
                  <td>{p.mobile || '—'}</td>
                  <td>{p.blood_group || '—'}</td>
                  <td>
                    <span className={`status status-${(p.status || '').toLowerCase()}`}>
                      {t(p.status)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formPatient !== undefined && (
        <PatientForm
          patient={formPatient}
          onClose={() => setFormPatient(undefined)}
          onSaved={() => {
            setFormPatient(undefined)
            load()
          }}
        />
      )}
    </section>
  )
}
