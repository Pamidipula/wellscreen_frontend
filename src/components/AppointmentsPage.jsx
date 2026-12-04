import { useEffect, useState } from 'react'
import {
  fetchAppointmentsList,
  fetchVideoJoin,
  getAppointment,
  updateAppointment,
  AuthError,
} from '../api/frappe'
import AppointmentForm from './AppointmentForm'
import VideoConsult, { canJoinVideo, MEET_DOMAIN } from './VideoConsult'
import { ChevronDown } from './Icons'
import { useLang } from '../i18n/LanguageContext'

const STATUSES = ['All Status', 'Scheduled', 'Open', 'Checked In', 'Closed', 'Cancelled', 'No Show']

// Status changes offered in the detail modal (collection: "Update
// Appointment Status"). Terminal states offer none.
const TRANSITIONS = {
  Scheduled: ['Checked In', 'Closed', 'Cancelled'],
  Open: ['Checked In', 'Closed', 'Cancelled'],
  'Checked In': ['Closed', 'Cancelled'],
}

const statusClass = (s) => `status status-${String(s || '').toLowerCase().replace(/\s+/g, '-')}`

function AppointmentDetail({ name, onClose, onChanged }) {
  const [record, setRecord] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [videoOn, setVideoOn] = useState(false)
  const { t } = useLang()

  useEffect(() => {
    Promise.all([
      getAppointment(name),
      fetchVideoJoin(name).catch(() => null),
    ])
      .then(([doc, video]) => setRecord({ ...doc, ...(video || {}) }))
      .catch((err) => setError(err.message))
  }, [name])

  async function setStatus(status) {
    setBusy(true)
    setError('')
    try {
      const updated = await updateAppointment(name, { status })
      setRecord(updated)
      onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const transitions = record ? TRANSITIONS[record.status] ?? [] : []

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className={`modal-card${videoOn ? ' modal-card-video' : ''}`} onClick={(e) => e.stopPropagation()}>
        <h2 className="panel-title">{t('Wellness Appointment')}</h2>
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
                <span className={statusClass(record.status)}>{t(record.status)}</span>
              </span>
              <span><strong>{t('Date')}:</strong> {record.appointment_date} {t('at')} {String(record.appointment_time).slice(0, 5)}</span>
              <span><strong>{t('Duration')}:</strong> {record.duration ? `${record.duration} min` : '—'}</span>
              <span><strong>{t('Type')}:</strong> {record.appointment_type || '—'}</span>
              <span><strong>{t('Visit mode')}:</strong> {record.visit_mode === 'Video' ? t('Video consultation') : t('Clinic visit')}</span>
              <span><strong>{t('Wellness Practitioner')}:</strong> {record.practitioner_name || '—'}</span>
              {record.department && (
                <span><strong>{t('Department')}:</strong> {record.department}</span>
              )}
              {record.company && <span><strong>{t('Company')}:</strong> {record.company}</span>}
            </div>

            {canJoinVideo(record) && (
              videoOn ? (
                <VideoConsult
                  room={record.video_room}
                  host={record.video_host || MEET_DOMAIN}
                  displayName={record.practitioner_name || record.patient_name}
                  onClose={() => setVideoOn(false)}
                  t={t}
                />
              ) : (
                <div className="modal-actions">
                  <button type="button" className="btn-primary" onClick={() => setVideoOn(true)}>{t('Join video')}</button>
                </div>
              )
            )}

            {transitions.length > 0 && (
              <div className="modal-actions transition-actions">
                {transitions.map((next) => (
                  <button
                    key={next}
                    type="button"
                    className={next === 'Cancelled' ? 'btn-secondary' : 'btn-primary'}
                    disabled={busy}
                    onClick={() => setStatus(next)}
                  >
                    {next === 'Checked In' ? t('Check In') : next === 'Closed' ? t('Close Visit') : t('Cancel Appointment')}
                  </button>
                ))}
              </div>
            )}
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

export default function AppointmentsPage({ search, onAuthError }) {
  const [appointments, setAppointments] = useState(null)
  const [status, setStatus] = useState('All Status')
  const [selected, setSelected] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const { t } = useLang()

  async function load() {
    try {
      setAppointments(await fetchAppointmentsList())
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else console.error(err)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rows = (appointments ?? [])
    .filter((a) => status === 'All Status' || a.status === status)
    .filter(
      (a) =>
        (a.patient_name || '').toLowerCase().includes(search.toLowerCase()) ||
        (a.practitioner_name || '').toLowerCase().includes(search.toLowerCase()),
    )

  return (
    <section className="panel">
      <div className="patients-toolbar">
        <h2 className="panel-title patients-title">{t('Appointments')}</h2>
        <div className="chip-select">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{t(s)}</option>
            ))}
          </select>
          <ChevronDown />
        </div>
        <button type="button" className="btn-primary" onClick={() => setShowForm(true)}>
          {t('+ Book Appointment')}
        </button>
      </div>

      {appointments === null ? (
        <p className="empty">{t('Loading appointments…')}</p>
      ) : rows.length === 0 ? (
        <p className="empty">{t('No appointments found')}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('Record')}</th>
                <th>{t('Date')}</th>
                <th>{t('Time')}</th>
                <th>{t('Member')}</th>
                <th>{t('Type')}</th>
                <th>{t('Visit mode')}</th>
                <th>{t('Wellness Practitioner')}</th>
                <th>{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.name} className="row-click" onClick={() => setSelected(a.name)}>
                  <td>{a.name}</td>
                  <td>{a.appointment_date}</td>
                  <td>{String(a.appointment_time).slice(0, 5)}</td>
                  <td><strong>{a.patient_name}</strong></td>
                  <td>{a.appointment_type || '—'}</td>
                  <td>{a.visit_mode === 'Video' ? t('Video consultation') : t('Clinic visit')}</td>
                  <td>{a.practitioner_name || '—'}</td>
                  <td><span className={statusClass(a.status)}>{t(a.status)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <AppointmentDetail
          name={selected}
          onClose={() => setSelected(null)}
          onChanged={load}
        />
      )}

      {showForm && (
        <AppointmentForm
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
