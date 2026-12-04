import { useEffect, useState } from 'react'
import {
  createMedication,
  updateMedication,
  fetchMedicationClasses,
  fetchDosageForms,
  uploadFile,
  HAS_SERVER,
} from '../api/frappe'
import { medicationImageSrc } from '../utils/medicationImages'
import { useLang } from '../i18n/LanguageContext'

const UOMS = ['mg', 'Milligram', 'mcg', 'Microgram', 'g', 'Gram', 'ml', 'Unit']

export default function MedicationForm({ medication, onClose, onSaved, defaultClass }) {
  const { t } = useLang()
  const editing = Boolean(medication)
  const [classes, setClasses] = useState(
    medication?.medication_class
      ? [{ name: medication.medication_class, medication_class: medication.medication_class }]
      : [],
  )
  const [forms, setForms] = useState(
    medication?.dosage_form
      ? [{ name: medication.dosage_form, dosage_form: medication.dosage_form }]
      : [],
  )
  const [classesReady, setClassesReady] = useState(false)
  const [form, setForm] = useState({
    generic_name: medication?.generic_name ?? '',
    medication_class: medication?.medication_class || defaultClass || '',
    strength: medication?.strength ?? '',
    strength_uom: medication?.strength_uom || 'mg',
    dosage_form: medication?.dosage_form || '',
    abbr: medication?.abbr ?? '',
  })
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchMedicationClasses()
      .then((rows) => { setClasses(rows); setClassesReady(true) })
      .catch((err) => { console.error(err); setClassesReady(true) })
    fetchDosageForms()
      .then((rows) => {
        setForms(rows)
        setForm((f) => {
          if (f.dosage_form) return f
          const tablet = rows.find((r) => /tablet/i.test(r.dosage_form || r.name || ''))
          return { ...f, dosage_form: tablet?.name || rows[0]?.name || '' }
        })
      })
      .catch((err) => console.error(err))
  }, [])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    if (!form.generic_name.trim() || !form.medication_class || form.strength === '') {
      setError(t('Generic name, class and strength are required'))
      return
    }
    if (HAS_SERVER && !file && !editing) {
      setError(t('Image is required'))
      return
    }
    setBusy(true)
    setError('')
    try {
      let custom_image
      if (file) custom_image = await uploadFile(file)
      const payload = { ...form, custom_image }
      if (editing) await updateMedication(medication.name, payload)
      else await createMedication(payload)
      onSaved()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const preview = file
    ? URL.createObjectURL(file)
    : editing
      ? medicationImageSrc(medication)
      : null

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <h2 className="panel-title">
          {editing ? t('Edit Medication') : t('New Medication')}
        </h2>

        {classesReady && classes.length === 0 && (
          <p className="detail-note">
            {t('Create a Medication Class first — medications must belong to a class.')}
          </p>
        )}

        <div className="form-grid">
          <label className="field form-span">
            <span>{t('Generic name *')}</span>
            <input
              value={form.generic_name}
              onChange={set('generic_name')}
              autoFocus
              placeholder={t('e.g. Paracetamol 500mg')}
            />
          </label>
          <label className="field">
            <span>{t('Medication class *')}</span>
            <select value={form.medication_class} onChange={set('medication_class')}>
              <option value="">{t('— Select class —')}</option>
              {classes.map((c) => (
                <option key={c.name} value={c.name}>
                  {t(c.medication_class || c.name)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Dosage form')}</span>
            <select value={form.dosage_form} onChange={set('dosage_form')}>
              <option value="">{t('— Select form —')}</option>
              {forms.map((f) => (
                <option key={f.name} value={f.name}>
                  {f.dosage_form || f.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Strength *')}</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.strength}
              onChange={set('strength')}
            />
          </label>
          <label className="field">
            <span>{t('Strength unit *')}</span>
            <select value={form.strength_uom} onChange={set('strength_uom')}>
              {UOMS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Abbreviation')}</span>
            <input value={form.abbr} onChange={set('abbr')} />
          </label>
          <label className="field form-span">
            <span>{editing ? t('Image') : t('Image *')}</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        {preview && (
          <img className="med-form-preview" src={preview} alt="" />
        )}

        {error && <p className="login-error" role="alert">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? t('Saving…') : editing ? t('Save Changes') : t('Create Medication')}
          </button>
        </div>
      </form>
    </div>
  )
}
