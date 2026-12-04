import { useEffect, useState } from 'react'
import {
  createProcedure,
  fetchOrderPractitioners,
  fetchPatients,
  fetchProcedureTemplates,
} from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

const today = () => new Date().toISOString().slice(0, 10)

export default function ProcedureForm({ onClose, onSaved }) {
  const [patients, setPatients] = useState([])
  const [templates, setTemplates] = useState(null)
  const [practitioners, setPractitioners] = useState([])
  const { t } = useLang()
  const [form, setForm] = useState({
    patient: '',
    procedure_template: '',
    practitioner: '',
    start_date: today(),
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchPatients().then(setPatients).catch((err) => console.error(err))
    fetchProcedureTemplates().then(setTemplates).catch((err) => console.error(err))
    fetchOrderPractitioners().then(setPractitioners).catch((err) => console.error(err))
  }, [])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    const practitioner = practitioners.find((p) => p.name === form.practitioner)
    if (!form.patient || !form.procedure_template || !form.practitioner) {
      setError(t('Member, procedure template and practitioner are required'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const payload = {
        patient: form.patient,
        procedure_template: form.procedure_template,
        start_date: form.start_date,
        practitioner: form.practitioner,
        company: practitioner?.company || 'BPS',
      }
      await createProcedure(payload)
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
        <h2 className="panel-title">{t('New Clinical Procedure')}</h2>

        {templates !== null && templates.length === 0 && (
          <p className="detail-note">
            {t('No Clinical Procedure Templates exist on the server yet — create one in Frappe (Healthcare > Clinical Procedure Template) before scheduling a procedure.')}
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
            <span>{t('Procedure template *')}</span>
            <select value={form.procedure_template} onChange={set('procedure_template')}>
              <option value="">{t('— Select procedure —')}</option>
              {(templates ?? []).map((tpl) => (
                <option key={tpl.name} value={tpl.name}>
                  {tpl.template || tpl.name}
                  {tpl.medical_department ? ` — ${tpl.medical_department}` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Wellness Practitioner *')}</span>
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
            <span>{t('Start date *')}</span>
            <input type="date" value={form.start_date} onChange={set('start_date')} />
          </label>
        </div>

        {error && <p className="login-error" role="alert">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? t('Saving…') : t('Create Procedure')}
          </button>
        </div>
      </form>
    </div>
  )
}
