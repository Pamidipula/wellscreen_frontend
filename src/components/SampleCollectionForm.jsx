import { useEffect, useState } from 'react'
import {
  createSampleCollection,
  fetchPatients,
  fetchLabTestSamples,
  getSessionUser,
} from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

function nowLocal() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

function toFrappeDatetime(local) {
  if (!local) return undefined
  const withSeconds = local.length === 16 ? `${local}:00` : local
  return withSeconds.replace('T', ' ')
}

export default function SampleCollectionForm({ onClose, onSaved }) {
  const [patients, setPatients] = useState([])
  const [samples, setSamples] = useState(null)
  const [collector, setCollector] = useState('')
  const { t } = useLang()
  const [form, setForm] = useState({
    patient: '',
    sample: '',
    collected_time: nowLocal(),
    sample_details: '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchPatients().then(setPatients).catch((err) => console.error(err))
    fetchLabTestSamples().then(setSamples).catch((err) => console.error(err))
    getSessionUser().then((u) => { if (u) setCollector(u) }).catch(() => {})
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
      const payload = { patient: form.patient }
      if (form.sample) payload.sample = form.sample
      if (form.collected_time) payload.collected_time = toFrappeDatetime(form.collected_time)
      if (form.sample_details) payload.sample_details = form.sample_details
      if (collector) payload.collected_by = collector
      await createSampleCollection(payload)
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
        <h2 className="panel-title">{t('New Sample Collection')}</h2>

        {samples !== null && samples.length === 0 && (
          <p className="detail-note">
            {t('No Lab Test Samples exist on the server yet — create one in Frappe (Healthcare > Lab Test Sample) before recording a collection.')}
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
            <span>{t('Sample')}</span>
            <select value={form.sample} onChange={set('sample')}>
              <option value="">{t('— Select sample —')}</option>
              {(samples ?? []).map((s) => (
                <option key={s.name} value={s.name}>
                  {s.sample || s.name}
                  {s.sample_uom ? ` (${s.sample_uom})` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Collected on')}</span>
            <input type="datetime-local" value={form.collected_time} onChange={set('collected_time')} />
          </label>
          <label className="field form-span">
            <span>{t('Collection details')}</span>
            <input type="text" value={form.sample_details} onChange={set('sample_details')} />
          </label>
        </div>

        {error && <p className="login-error" role="alert">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? t('Saving…') : t('Create Sample Collection')}
          </button>
        </div>
      </form>
    </div>
  )
}
