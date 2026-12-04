import { useMemo, useState } from 'react'
import { ChevronDown } from './Icons'
import { useLang } from '../i18n/LanguageContext'

function FilterChip({ value, options, onChange, t }) {
  return (
    <div className="chip-select">
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o} value={o}>{t(o)}</option>
        ))}
      </select>
      <ChevronDown />
    </div>
  )
}

export default function AppointmentsPanel({ appointments, search }) {
  const [status, setStatus] = useState('All Status')
  const [dept, setDept] = useState('All Departments')
  const { t } = useLang()

  const departments = useMemo(
    () => ['All Departments', ...new Set(appointments.map((a) => a.department).filter(Boolean))],
    [appointments],
  )
  const statuses = useMemo(
    () => ['All Status', ...new Set(appointments.map((a) => a.status).filter(Boolean))],
    [appointments],
  )

  const rows = appointments
    .filter((a) => status === 'All Status' || a.status === status)
    .filter((a) => dept === 'All Departments' || a.department === dept)
    .filter((a) =>
      a.patient_name.toLowerCase().includes(search.toLowerCase()),
    )

  return (
    <section className="panel">
      <h2 className="panel-title">{t('Appointments')}</h2>
      <div className="chip-row">
        <FilterChip value={status} options={statuses} onChange={setStatus} t={t} />
        <FilterChip value={dept} options={departments} onChange={setDept} t={t} />
      </div>

      {rows.length === 0 ? (
        <p className="empty">{t('No appointments found')}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('Time')}</th>
                <th>{t('Member')}</th>
                <th>{t('Wellness Practitioner')}</th>
                <th>{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.name}>
                  <td>{String(a.appointment_time).slice(0, 5)}</td>
                  <td>{a.patient_name}</td>
                  <td>{a.practitioner_name}</td>
                  <td>
                    <span className={`status status-${a.status.toLowerCase().replace(/\s+/g, '-')}`}>
                      {t(a.status)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
