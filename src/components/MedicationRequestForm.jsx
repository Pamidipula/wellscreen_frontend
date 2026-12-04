import { useEffect, useState } from 'react'
import {
  createMedicationRequest,
  fetchDosageForms,
  fetchMedicationItems,
  fetchOrderPractitioners,
  fetchPatients,
  fetchPrescriptionDosages,
} from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

const today = () => new Date().toISOString().slice(0, 10)
const nowTime = () => new Date().toTimeString().slice(0, 5)

export default function MedicationRequestForm({ onClose, onSaved }) {
  const { t } = useLang()
  const [patients, setPatients] = useState([])
  const [practitioners, setPractitioners] = useState([])
  const [items, setItems] = useState([])
  const [forms, setForms] = useState([])
  const [dosages, setDosages] = useState([])
  const [form, setForm] = useState({
    patient: '',
    practitioner: '',
    medication_item: '',
    dosage_form: '',
    dosage: '',
    quantity: '1',
    order_date: today(),
    order_time: nowTime(),
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchPatients().then(setPatients).catch((err) => console.error(err))
    fetchOrderPractitioners().then(setPractitioners).catch((err) => console.error(err))
    fetchMedicationItems().then(setItems).catch((err) => console.error(err))
    fetchDosageForms().then(setForms).catch((err) => console.error(err))
    fetchPrescriptionDosages().then(setDosages).catch((err) => console.error(err))
  }, [])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    const practitioner = practitioners.find((p) => p.name === form.practitioner)
    if (!form.patient || !form.practitioner || !form.medication_item || !form.dosage_form || !form.dosage) {
      setError(t('Member, practitioner, medication, dosage form and dosage are required'))
      return
    }
    if (!practitioner?.company) {
      setError(t('The selected practitioner has no company'))
      return
    }
    setBusy(true)
    setError('')
    try {
      await createMedicationRequest({
        patient: form.patient,
        practitioner: form.practitioner,
        company: practitioner.company,
        medication_item: form.medication_item,
        dosage_form: form.dosage_form,
        dosage: form.dosage,
        quantity: form.quantity,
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
        <h2 className="panel-title">{t('New Medication Request')}</h2>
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
          <label className="field form-span">
            <span>{t('Medication item *')}</span>
            <select value={form.medication_item} onChange={set('medication_item')}>
              <option value="">{t('— Select medication —')}</option>
              {items.map((item) => (
                <option key={item.name} value={item.name}>{item.item_name || item.name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Dosage form *')}</span>
            <select value={form.dosage_form} onChange={set('dosage_form')}>
              <option value="">{t('— Select form —')}</option>
              {forms.map((row) => (
                <option key={row.name} value={row.name}>{row.dosage_form || row.name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Dosage *')}</span>
            <select value={form.dosage} onChange={set('dosage')}>
              <option value="">{t('— Select dosage —')}</option>
              {dosages.map((row) => (
                <option key={row.name} value={row.name}>{row.name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Quantity')}</span>
            <input type="number" min="1" value={form.quantity} onChange={set('quantity')} />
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
            {busy ? t('Saving…') : t('Create Medication Request')}
          </button>
        </div>
      </form>
    </div>
  )
}
