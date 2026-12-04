import { useEffect, useState } from 'react'
import {
  createServiceRequest,
  fetchOrderPractitioners,
  fetchOrderTemplates,
  fetchPatients,
} from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

const TEMPLATE_TYPES = [
  'Lab Test Template',
  'Clinical Procedure Template',
  'Therapy Type',
  'Observation Template',
  'Appointment Type',
]

const today = () => new Date().toISOString().slice(0, 10)
const nowTime = () => new Date().toTimeString().slice(0, 5)

function templateLabel(row, doctype) {
  if (doctype === 'Lab Test Template') return row.lab_test_name || row.name
  if (doctype === 'Appointment Type') return row.appointment_type || row.name
  if (doctype === 'Clinical Procedure Template') return row.template || row.name
  return row.name
}

export default function ServiceRequestForm({ onClose, onSaved }) {
  const { t } = useLang()
  const [patients, setPatients] = useState([])
  const [practitioners, setPractitioners] = useState([])
  const [templates, setTemplates] = useState([])
  const [form, setForm] = useState({
    patient: '',
    practitioner: '',
    template_dt: 'Clinical Procedure Template',
    template_dn: '',
    order_date: today(),
    order_time: nowTime(),
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchPatients().then(setPatients).catch((err) => console.error(err))
    fetchOrderPractitioners().then(setPractitioners).catch((err) => console.error(err))
  }, [])

  useEffect(() => {
    let cancelled = false
    setTemplates([])
    setForm((f) => ({ ...f, template_dn: '' }))
    fetchOrderTemplates(form.template_dt)
      .then((rows) => { if (!cancelled) setTemplates(rows) })
      .catch((err) => console.error(err))
    return () => { cancelled = true }
  }, [form.template_dt])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    const practitioner = practitioners.find((p) => p.name === form.practitioner)
    if (!form.patient || !form.practitioner || !form.template_dn) {
      setError(t('Member, practitioner and order template are required'))
      return
    }
    if (!practitioner?.company) {
      setError(t('The selected practitioner has no company'))
      return
    }
    setBusy(true)
    setError('')
    try {
      await createServiceRequest({
        patient: form.patient,
        practitioner: form.practitioner,
        company: practitioner.company,
        template_dt: form.template_dt,
        template_dn: form.template_dn,
        order_date: form.order_date,
        order_time: form.order_time,
      })
      onSaved()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2 className="panel-title">{t('New Service Request')}</h2>
        <div className="form-grid">
          <label className="field form-span">
            <span>{t('Member *')}</span>
            <select value={form.patient} onChange={set('patient')} autoFocus>
              <option value="">{t('— Select member —')}</option>
              {patients.map((p) => (
                <option key={p.name} value={p.name}>{p.patient_name} ({p.name})</option>
              ))}
            </select>
          </label>
          <label className="field form-span">
            <span>{t('Wellness Practitioner *')}</span>
            <select value={form.practitioner} onChange={set('practitioner')}>
              <option value="">{t('— Select wellness practitioner —')}</option>
              {practitioners.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.practitioner_name}{p.company ? ` — ${p.company}` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Order template type *')}</span>
            <select value={form.template_dt} onChange={set('template_dt')}>
              {TEMPLATE_TYPES.map((dt) => (
                <option key={dt} value={dt}>{t(dt)}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Order template *')}</span>
            {templates.length > 0 ? (
              <select value={form.template_dn} onChange={set('template_dn')}>
                <option value="">{t('— Select template —')}</option>
                {templates.map((row) => (
                  <option key={row.name} value={row.name}>{templateLabel(row, form.template_dt)}</option>
                ))}
              </select>
            ) : (
              <input
                value={form.template_dn}
                onChange={set('template_dn')}
                placeholder={t('Template name')}
              />
            )}
          </label>
          <label className="field">
            <span>{t('Order date *')}</span>
            <input type="date" value={form.order_date} onChange={set('order_date')} />
          </label>
          <label className="field">
            <span>{t('Order time *')}</span>
            <input type="time" value={form.order_time} onChange={set('order_time')} />
          </label>
        </div>
        {error && <p className="login-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>{t('Cancel')}</button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? t('Saving…') : t('Create Service Request')}
          </button>
        </div>
      </form>
    </div>
  )
}
