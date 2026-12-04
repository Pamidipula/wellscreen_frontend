import { useEffect, useState } from 'react'
import {
  createLabTest,
  fetchPatients,
  fetchLabTestTemplates,
  fetchMaster,
} from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

const today = () => new Date().toISOString().slice(0, 10)
const now = () => new Date().toTimeString().slice(0, 8)

export default function LabTestForm({ onClose, onSaved }) {
  const [patients, setPatients] = useState([])
  const [templates, setTemplates] = useState(null)
  const [practitioners, setPractitioners] = useState([])
  const { t } = useLang()
  const [form, setForm] = useState({
    patient: '',
    template: '',
    practitioner: '',
    date: today(),
    time: now(),
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchPatients().then(setPatients).catch((err) => console.error(err))
    fetchLabTestTemplates().then(setTemplates).catch((err) => console.error(err))
    fetchMaster('practitioners').then(setPractitioners).catch((err) => console.error(err))
  }, [])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    if (!form.patient || !form.template) {
      setError(t('Member and lab test template are required'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const patient = patients.find((p) => p.name === form.patient)
      const payload = {
        patient: form.patient,
        template: form.template,
        date: form.date,
      }
      if (form.time) {
        payload.time = form.time.length === 5 ? `${form.time}:00` : form.time
      }
      if (form.practitioner) payload.practitioner = form.practitioner
      if (patient?.sex) payload.patient_sex = patient.sex
      await createLabTest(payload)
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
        <h2 className="panel-title">{t('New Lab Test')}</h2>

        {templates !== null && templates.length === 0 && (
          <p className="detail-note">
            {t('No Lab Test Templates exist on the server yet — create one in Frappe (Healthcare > Lab Test Template) before ordering a test.')}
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
          <label className="field form-span">
            <span>{t('Test template *')}</span>
            <select value={form.template} onChange={set('template')}>
              <option value="">{t('— Select test —')}</option>
              {(templates ?? []).map((tpl) => (
                <option key={tpl.name} value={tpl.name}>
                  {tpl.lab_test_name || tpl.name}
                  {tpl.lab_test_code ? ` (${tpl.lab_test_code})` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Wellness Practitioner')}</span>
            <select value={form.practitioner} onChange={set('practitioner')}>
              <option value="">{t('— None —')}</option>
              {practitioners.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.practitioner_name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Date *')}</span>
            <input type="date" value={form.date} onChange={set('date')} />
          </label>
          <label className="field">
            <span>{t('Time')}</span>
            <input type="time" step="1" value={form.time} onChange={set('time')} />
          </label>
        </div>

        {error && <p className="login-error" role="alert">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? t('Saving…') : t('Create Lab Test')}
          </button>
        </div>
      </form>
    </div>
  )
}
