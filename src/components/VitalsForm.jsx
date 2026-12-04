import { useEffect, useState } from 'react'
import { createVitalSigns, fetchPatients } from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

const now = () => new Date().toTimeString().slice(0, 8)
const today = () => new Date().toISOString().slice(0, 10)

export default function VitalsForm({ onClose, onSaved }) {
  const [patients, setPatients] = useState([])
  const { t } = useLang()
  const [form, setForm] = useState({
    patient: '',
    signs_date: today(),
    signs_time: now(),
    temperature: '',
    pulse: '',
    respiratory_rate: '',
    bp_systolic: '',
    bp_diastolic: '',
    glucose: '',
    height: '',
    weight: '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchPatients()
      .then(setPatients)
      .catch((err) => console.error(err))
  }, [])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    if (!form.patient) {
      setError(t('Select a member'))
      return
    }
    setBusy(true)
    setError('')
    try {
      // Send only filled-in measurements; empty strings would fail
      // Frappe's numeric field validation.
      const payload = { patient: form.patient, signs_date: form.signs_date, signs_time: form.signs_time }
      for (const k of ['temperature', 'pulse', 'respiratory_rate', 'bp_systolic', 'bp_diastolic', 'glucose', 'height', 'weight']) {
        if (form[k] !== '') payload[k] = Number(form[k])
      }
      await createVitalSigns(payload)
      onSaved()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <h2 className="panel-title">{t('Record Vitals & Measurements')}</h2>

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
            <span>{t('Date *')}</span>
            <input type="date" value={form.signs_date} onChange={set('signs_date')} />
          </label>
          <label className="field">
            <span>{t('Time')}</span>
            <input type="time" step="1" value={form.signs_time} onChange={set('signs_time')} />
          </label>
          <label className="field">
            <span>{t('Temperature (°C)')}</span>
            <input type="number" step="0.1" min="25" max="45" value={form.temperature} onChange={set('temperature')} />
          </label>
          <label className="field">
            <span>{t('Pulse (bpm)')}</span>
            <input type="number" min="0" max="300" value={form.pulse} onChange={set('pulse')} />
          </label>
          <label className="field">
            <span>{t('Respiratory rate (/min)')}</span>
            <input type="number" min="0" max="120" value={form.respiratory_rate} onChange={set('respiratory_rate')} />
          </label>
          <label className="field">
            <span>{t('BP systolic (mmHg)')}</span>
            <input type="number" min="0" max="300" value={form.bp_systolic} onChange={set('bp_systolic')} />
          </label>
          <label className="field">
            <span>{t('BP diastolic (mmHg)')}</span>
            <input type="number" min="0" max="200" value={form.bp_diastolic} onChange={set('bp_diastolic')} />
          </label>
          <label className="field">
            <span>{t('Glucose (mg/dL)')}</span>
            <input type="number" step="1" min="0" max="800" value={form.glucose} onChange={set('glucose')} />
          </label>
          <label className="field">
            <span>{t('Height (m)')}</span>
            <input type="number" step="0.01" min="0" max="2.5" value={form.height} onChange={set('height')} />
          </label>
          <label className="field">
            <span>{t('Weight (kg)')}</span>
            <input type="number" step="0.1" min="0" max="400" value={form.weight} onChange={set('weight')} />
          </label>
        </div>

        {error && <p className="login-error" role="alert">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? t('Saving…') : t('Save Vitals')}
          </button>
        </div>
      </form>
    </div>
  )
}
