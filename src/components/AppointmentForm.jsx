import { useEffect, useState } from 'react'
import { createAppointment, fetchPatients, fetchMaster } from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

const today = () => new Date().toISOString().slice(0, 10)

export default function AppointmentForm({ onClose, onSaved }) {
  const { t } = useLang()
  const [patients, setPatients] = useState([])
  const [types, setTypes] = useState(null)
  const [practitioners, setPractitioners] = useState(null)
  const [form, setForm] = useState({
    patient: '',
    appointment_type: '',
    practitioner: '',
    appointment_date: today(),
    appointment_time: '10:00',
    duration: 15,
    visit_mode: 'Clinic',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchPatients().then(setPatients).catch((err) => console.error(err))
    fetchMaster('appointmentTypes').then(setTypes).catch((err) => console.error(err))
    fetchMaster('practitioners').then(setPractitioners).catch((err) => console.error(err))
  }, [])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  // Picking a type pre-fills its default duration.
  function setType(e) {
    const value = e.target.value
    const type = (types ?? []).find((t) => t.name === value)
    setForm({
      ...form,
      appointment_type: value,
      duration: type?.default_duration || form.duration,
    })
  }

  async function submit(e) {
    e.preventDefault()
    if (!form.patient || !form.appointment_type || !form.practitioner) {
      setError(t('Member, appointment type and wellness practitioner are required'))
      return
    }
    setBusy(true)
    setError('')
    try {
      await createAppointment({
        patient: form.patient,
        appointment_type: form.appointment_type,
        practitioner: form.practitioner,
        appointment_date: form.appointment_date,
        appointment_time: `${form.appointment_time}:00`.slice(0, 8),
        duration: Number(form.duration) || 15,
        visit_mode: form.visit_mode || 'Clinic',
      })
      onSaved()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const missingMasters =
    (types !== null && types.length === 0) ||
    (practitioners !== null && practitioners.length === 0)

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <h2 className="panel-title">{t('New Wellness Appointment')}</h2>

        {missingMasters && (
          <p className="detail-note">
            {t('Booking needs at least one Appointment Type and one Wellness Practitioner on the server — create the missing masters in Frappe first.')}
          </p>
        )}

        <div className="form-grid">
          <label className="field form-span">
            <span>{t('Member *')}</span>
            <select value={form.patient} onChange={set('patient')} autoFocus>
              <option value="">{t('— Select member —')}</option>
              {patients.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.patient_name} ({p.name})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Appointment type *')}</span>
            <select value={form.appointment_type} onChange={setType}>
              <option value="">{t('— Select type —')}</option>
              {(types ?? []).map((atype) => (
                <option key={atype.name} value={atype.name}>
                  {atype.appointment_type || atype.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Wellness Practitioner *')}</span>
            <select value={form.practitioner} onChange={set('practitioner')}>
              <option value="">{t('— Select wellness practitioner —')}</option>
              {(practitioners ?? []).map((p) => (
                <option key={p.name} value={p.name}>
                  {p.practitioner_name}
                  {p.department ? ` — ${p.department}` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="field form-span">
            <span>{t('Visit mode')}</span>
            <select value={form.visit_mode || 'Clinic'} onChange={set('visit_mode')}>
              <option value="Clinic">{t('Clinic visit')}</option>
              <option value="Video">{t('Video consultation')}</option>
            </select>
          </label>
          {form.visit_mode === 'Video' && (
            <p className="detail-note form-span">{t('The member and the practitioner join the video from this visit.')}</p>
          )}
          <label className="field">
            <span>{t('Date *')}</span>
            <input type="date" value={form.appointment_date} onChange={set('appointment_date')} />
          </label>
          <label className="field">
            <span>{t('Time *')}</span>
            <input type="time" value={form.appointment_time} onChange={set('appointment_time')} />
          </label>
          <label className="field">
            <span>{t('Duration (min)')}</span>
            <input type="number" min="5" max="240" value={form.duration} onChange={set('duration')} />
          </label>
        </div>

        {error && <p className="login-error" role="alert">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? t('Booking…') : t('Book Appointment')}
          </button>
        </div>
      </form>
    </div>
  )
}
